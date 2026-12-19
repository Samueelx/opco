import fs from "fs";
import path from "path";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import multer from "multer";
import csv from "csv-parser";
import { isValidISODate, normalizeReportingDateISO } from "./utils.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export const DEFAULT_PSP_ID = "0800002";

const uploadDirectory = join(__dirname, "../uploads/");
if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, { recursive: true });
}

const MAX_CSV_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const csvFileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || "").toLowerCase();
  const allowedMimes = new Set([
    "text/csv",
    "application/csv",
    "application/vnd.ms-excel",
    "text/plain",
    "text/tab-separated-values",
    "application/octet-stream",
  ]);
  if (ext === ".csv" || ext === ".tsv" || ext === ".txt" || allowedMimes.has(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only CSV files (.csv) are allowed."));
  }
};

export const csvUpload = multer({
  dest: uploadDirectory,
  limits: { fileSize: MAX_CSV_FILE_SIZE_BYTES },
  fileFilter: csvFileFilter,
});

export const handleCsvUpload = (req, res, next) => {
  csvUpload.single("file")(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        return res
          .status(400)
          .json({ message: "CSV file exceeds the 10 MB size limit." });
      }
      return res.status(400).json({ message: err.message || "Invalid file upload." });
    }
    next();
  });
};

export const safeDeleteFile = (filePath) => {
  if (!filePath) return;
  fs.unlink(filePath, (err) => {
    if (err && err.code !== "ENOENT") {
      console.error("Failed to delete temporary CSV file:", err);
    }
  });
};

/**
 * Strips BOM, lowercases, and removes all non-alphanumeric characters so headers like
 * "Number  of ML-related STRs reported" and "NUMBER_OF_ML_RELATED_STRs_REPORTED"
 * normalize to the exact same key ("numberofmlrelatedstrsreported").
 */
export const normalizeHeaderKey = (header) => {
  if (header == null) return "";
  return String(header)
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
};

/**
 * Counts occurrences of candidate delimiters outside double quotes on the first non-empty line.
 */
const countOutsideQuotes = (line, delimiter) => {
  let count = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && ch === delimiter) {
      count++;
    }
  }
  return count;
};

export const detectDelimiter = (filePath) => {
  const fd = fs.openSync(filePath, "r");
  try {
    const buffer = Buffer.alloc(8192);
    const bytesRead = fs.readSync(fd, buffer, 0, buffer.length, 0);
    const sample = buffer.toString("utf8", 0, bytesRead).replace(/^\uFEFF/, "");
    const firstLine = sample
      .split(/\r?\n/)
      .find((line) => line.trim().length > 0);
    if (!firstLine) return ",";

    const counts = {
      ",": countOutsideQuotes(firstLine, ","),
      "\t": countOutsideQuotes(firstLine, "\t"),
      ";": countOutsideQuotes(firstLine, ";"),
    };

    if (counts["\t"] > counts[","] && counts["\t"] >= counts[";"]) return "\t";
    if (counts[";"] > counts[","] && counts[";"] > counts["\t"]) return ";";
    return ",";
  } finally {
    fs.closeSync(fd);
  }
};

/**
 * Parses a CSV (or TSV/semicolon-separated) file into rows with normalized header keys.
 * Completely blank rows are skipped while preserving accurate 1-based CSV row numbers.
 */
export const parseCsvFile = (filePath) =>
  new Promise((resolve, reject) => {
    const separator = detectDelimiter(filePath);
    const headers = [];
    const normalizedHeaders = new Set();
    const rows = [];
    let csvRowNumber = 1; // Row 1 is the header row

    fs.createReadStream(filePath)
      .pipe(
        csv({
          separator,
          mapHeaders: ({ header }) => {
            const cleaned = String(header || "").replace(/^\uFEFF/, "").trim();
            if (cleaned) {
              headers.push(cleaned);
              normalizedHeaders.add(normalizeHeaderKey(cleaned));
            }
            return cleaned;
          },
          mapValues: ({ value }) =>
            typeof value === "string"
              ? value.replace(/^\uFEFF/, "").trim()
              : value,
        })
      )
      .on("data", (raw) => {
        csvRowNumber += 1;
        const values = Object.values(raw);
        const isBlank = values.every(
          (v) => v == null || String(v).trim() === ""
        );
        if (isBlank) return;

        const normalized = {};
        for (const [key, val] of Object.entries(raw)) {
          const normKey = normalizeHeaderKey(key);
          if (normKey) {
            normalized[normKey] = val == null ? "" : String(val).trim();
          }
        }

        rows.push({
          rowNumber: csvRowNumber,
          raw,
          normalized,
        });
      })
      .on("end", () => {
        resolve({
          separator,
          headers,
          normalizedHeaders,
          rows,
        });
      })
      .on("error", reject);
  });

/**
 * Validates that every required column spec matches at least one header present in the CSV.
 * Each spec is { label: string, aliases: string[] } where aliases are normalized keys.
 */
export const findMissingHeaders = (normalizedHeaders, requiredColumns) => {
  const missing = [];
  for (const col of requiredColumns) {
    const found = col.aliases.some((alias) => normalizedHeaders.has(alias));
    if (!found) {
      missing.push(col.label);
    }
  }
  return missing;
};

/**
 * Returns the first matching column value from a normalized row by alias list.
 */
export const getNormalizedField = (normalizedRow, aliases) => {
  for (const alias of aliases) {
    if (Object.prototype.hasOwnProperty.call(normalizedRow, alias)) {
      return normalizedRow[alias];
    }
  }
  return undefined;
};

/**
 * Normalizes PSP ID while recovering leading zeros stripped by Excel (e.g., "800002" -> "0800002").
 */
export const normalizePspId = (value, defaultPspId = DEFAULT_PSP_ID) => {
  const cleaned = value == null ? "" : String(value).trim();
  if (!cleaned) return defaultPspId;
  // Excel often strips the leading 0 from 7-digit CBK PSP codes like 0800002 -> 800002
  if (/^8\d{5}$/.test(cleaned)) {
    return `0${cleaned}`;
  }
  return cleaned;
};

/**
 * Parses and validates a reporting date string into ISO YYYY-MM-DD.
 * Accepts DD/MM/YYYY (primary), DD/MM/YY, DD-MM-YYYY, or YYYY-MM-DD.
 * Rejects month-name formats such as DD-Mon-YYYY.
 */
export const parseReportingDateStrict = (value, fieldLabel = "Reporting date") => {
  const raw = value == null ? "" : String(value).replace(/^\uFEFF/, "").trim();
  if (!raw) {
    throw new Error(`${fieldLabel} is required.`);
  }
  const isAllowedFormat =
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/.test(raw) ||
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.test(raw);

  if (!isAllowedFormat) {
    throw new Error(
      `Invalid ${fieldLabel} "${raw}". Expected DD/MM/YYYY (or YYYY-MM-DD).`
    );
  }

  const iso = normalizeReportingDateISO(raw);
  if (!isValidISODate(iso)) {
    throw new Error(
      `Invalid ${fieldLabel} "${raw}". Expected a valid calendar date in DD/MM/YYYY (or YYYY-MM-DD) format.`
    );
  }
  return iso;
};

/**
 * Strictly parses an integer from a CSV cell (handles thousands separators and "-" / empty as 0).
 */
export const parseIntStrict = (
  value,
  fieldLabel,
  { allowEmptyAsZero = true, min = 0 } = {}
) => {
  const raw = value == null ? "" : String(value).trim().replace(/^"|"$/g, "").trim();
  if (raw === "" || raw === "-") {
    if (allowEmptyAsZero) return 0;
    throw new Error(`${fieldLabel} is required.`);
  }
  const cleaned = raw.replace(/,/g, "");
  const num = Number(cleaned);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    throw new Error(`Invalid integer for ${fieldLabel}: "${raw}".`);
  }
  if (min != null && num < min) {
    throw new Error(`${fieldLabel} cannot be less than ${min} (got "${raw}").`);
  }
  return num;
};

/**
 * Strictly parses a float/amount from a CSV cell (handles thousands separators and "-" / empty as 0).
 */
export const parseFloatStrict = (
  value,
  fieldLabel,
  { allowEmptyAsZero = true, min = 0 } = {}
) => {
  const raw = value == null ? "" : String(value).trim().replace(/^"|"$/g, "").trim();
  if (raw === "" || raw === "-") {
    if (allowEmptyAsZero) return 0;
    throw new Error(`${fieldLabel} is required.`);
  }
  const cleaned = raw.replace(/,/g, "");
  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid number for ${fieldLabel}: "${raw}".`);
  }
  if (min != null && num < min) {
    throw new Error(`${fieldLabel} cannot be less than ${min} (got "${raw}").`);
  }
  return num;
};
