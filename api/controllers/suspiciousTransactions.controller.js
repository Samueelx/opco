import path from "path";

import prisma from "../lib/prisma.js";
import {
  getReportingDateVariants,
  normalizeReportingDateISO,
  parseAmount,
} from "../utils/utils.js";
import {
  findMissingHeaders,
  getNormalizedField,
  normalizeHeaderKey,
  normalizePspId,
  parseCsvFile,
  parseFloatStrict,
  parseIntStrict,
  parseReportingDateStrict,
  safeDeleteFile,
} from "../utils/csvUpload.js";

const TRANSACTION_FLAG_MAP = {
  MLCFTFC01: "MLCFTFC01",
  MLCFTFCO1: "MLCFTFC01",
  SUSPICIOUS: "MLCFTFC01",
  "SUSPICIOUS TRANSACTION": "MLCFTFC01",
  "SUSPICIOUS TRANSACTIONS": "MLCFTFC01",
  STR: "MLCFTFC01",
  MLCFTFC02: "MLCFTFC02",
  MLCFTFCO2: "MLCFTFC02",
  CASH: "MLCFTFC02",
  "CASH TRANSACTION": "MLCFTFC02",
  "CASH TRANSACTIONS": "MLCFTFC02",
  CTR: "MLCFTFC02",
};

export const mapTransactionFlag = (flag) => {
  if (flag == null) return null;
  const cleaned = String(flag).trim().toUpperCase().replace(/\s+/g, " ");
  return TRANSACTION_FLAG_MAP[cleaned] || null;
};

const STR_COLUMN_SPECS = {
  pspId: {
    label: "PSP ID",
    aliases: ["pspid"],
  },
  reportingDate: {
    label: "Reporting date",
    aliases: ["reportingdate"],
  },
  transactionFlag: {
    label: "Transaction Flag",
    aliases: ["transactionflag"],
  },
  mlStrs: {
    label: "Number of ML-related STRs reported",
    aliases: [
      "numberofmlrelatedstrsreported",
      "noofmlrelatedstrsreported",
      "numberofmlrelatedstrs",
      "mlrelatedstrs",
    ],
  },
  tfStrs: {
    label: "Number of TF-related STRs reported",
    aliases: [
      "numberoftfrelatedstrsreported",
      "nooftfrelatedstrsreported",
      "numberoftfrelatedstrs",
      "tfrelatedstrs",
    ],
  },
  pfStrs: {
    label: "Number of PF-related STRs reported",
    aliases: [
      "numberofpfrelatedstrsreported",
      "noofpfrelatedstrsreported",
      "numberofpfrelatedstrs",
      "pfrelatedstrs",
    ],
  },
  txAbove15kCount: {
    label: "No of transactions above USD 15,000",
    aliases: [
      "nooftransactionsaboveusd15000",
      "numberoftransactionsaboveusd15000",
      "numberoftransactionsabove15000",
      "nooftransactionsabove15000",
    ],
  },
  txAbove15kValue: {
    label: "Total value of transactions above USD 15,000 in Ksh'000",
    aliases: [
      "totalvalueoftransactionsaboveusd15000inksh000",
      "totalvalueoftransactionsaboveusd15000inkes000",
      "totalvalueoftransactionsaboveusd15000",
      "totalvalueoftransactionsabove15000",
    ],
  },
};

const REQUIRED_STR_COLUMNS = [
  STR_COLUMN_SPECS.reportingDate,
  STR_COLUMN_SPECS.transactionFlag,
  STR_COLUMN_SPECS.mlStrs,
  STR_COLUMN_SPECS.tfStrs,
  STR_COLUMN_SPECS.pfStrs,
  STR_COLUMN_SPECS.txAbove15kCount,
  STR_COLUMN_SPECS.txAbove15kValue,
];

export const parseSuspiciousTransactionCsvRow = (normalizedRow) => {
  const rawReportingDate = getNormalizedField(
    normalizedRow,
    STR_COLUMN_SPECS.reportingDate.aliases
  );
  const rawFlag = getNormalizedField(
    normalizedRow,
    STR_COLUMN_SPECS.transactionFlag.aliases
  );

  // Skip accidentally repeated header rows inside CSV body
  if (
    normalizeHeaderKey(rawReportingDate) === "reportingdate" ||
    normalizeHeaderKey(rawFlag) === "transactionflag"
  ) {
    return null;
  }

  const pspId = normalizePspId(
    getNormalizedField(normalizedRow, STR_COLUMN_SPECS.pspId.aliases)
  );
  const reportingDate = parseReportingDateStrict(
    rawReportingDate,
    "Reporting date"
  );

  const transactionFlag = mapTransactionFlag(rawFlag);
  if (!transactionFlag) {
    throw new Error(
      `Invalid Transaction Flag "${rawFlag || ""}". Expected MLCFTFC01 (Suspicious) or MLCFTFC02 (Cash).`
    );
  }

  return {
    pspId,
    reportingDate,
    transactionFlag,
    numberOfMLRelatedSTRsReported: parseIntStrict(
      getNormalizedField(normalizedRow, STR_COLUMN_SPECS.mlStrs.aliases),
      STR_COLUMN_SPECS.mlStrs.label
    ),
    numberOfTFRelatedSTRsReported: parseIntStrict(
      getNormalizedField(normalizedRow, STR_COLUMN_SPECS.tfStrs.aliases),
      STR_COLUMN_SPECS.tfStrs.label
    ),
    numberOfPFRelatedSTRsReported: parseIntStrict(
      getNormalizedField(normalizedRow, STR_COLUMN_SPECS.pfStrs.aliases),
      STR_COLUMN_SPECS.pfStrs.label
    ),
    numberOfTransactionsAbove15000: parseIntStrict(
      getNormalizedField(normalizedRow, STR_COLUMN_SPECS.txAbove15kCount.aliases),
      STR_COLUMN_SPECS.txAbove15kCount.label
    ),
    totalValueOfTransactionsAbove15000: parseFloatStrict(
      getNormalizedField(normalizedRow, STR_COLUMN_SPECS.txAbove15kValue.aliases),
      STR_COLUMN_SPECS.txAbove15kValue.label
    ),
  };
};

// Get all Suspicious Transactions (optionally filtered by ?reportingDate=YYYY-MM-DD)
export const getSuspiciousTransactions = async (req, res) => {
  try {
    const userTokenUserType = req.userType;

    if (userTokenUserType !== "compliance" && userTokenUserType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const { reportingDate } = req.query;
    const where = reportingDate
      ? { reportingDate: { in: getReportingDateVariants(reportingDate) } }
      : {};

    const suspiciousTransactions =
      await prisma.suspiciousTransaction.findMany({ where });

    res.status(200).json(suspiciousTransactions);
  } catch (error) {
    console.error("Failed to fetch Suspicious Transactions:", error);
    res.status(500).json({ message: "Failed to fetch Suspicious Transactions!" });
  }
};

// Get Suspicious Transactions by Reporting Date
export const getSuspiciousTransaction = async (req, res) => {
  const date = req.params.reportingDate;

  try {
    const userTokenUserType = req.userType;

    if (userTokenUserType !== "compliance" && userTokenUserType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const suspiciousTransaction = await prisma.suspiciousTransaction.findMany({
      where: {
        reportingDate: { in: getReportingDateVariants(date) },
      },
    });

    res.status(200).json(suspiciousTransaction);
  } catch (error) {
    console.error("Failed to fetch Suspicious Transaction:", error);
    res.status(500).json({ message: "Failed to fetch Suspicious Transaction!" });
  }
};

// Create a Suspicious Transaction
export const createSuspiciousTransaction = async (req, res) => {
  const {
    pspId,
    reportingDate,
    transactionFlag,
    numberOfMLRelatedSTRsReported,
    numberOfTFRelatedSTRsReported,
    numberOfPFRelatedSTRsReported,
    numberOfTransactionsAbove15000,
    totalValueOfTransactionsAbove15000,
  } = req.body;

  try {
    const userTokenUserType = req.userType;

    if (userTokenUserType !== "compliance" && userTokenUserType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const mappedFlag = mapTransactionFlag(transactionFlag);
    if (!mappedFlag) {
      return res.status(400).json({
        message:
          "Invalid Transaction Flag. Expected MLCFTFC01 (Suspicious) or MLCFTFC02 (Cash).",
      });
    }

    const newSuspiciousTransaction = await prisma.suspiciousTransaction.create({
      data: {
        pspId: normalizePspId(pspId),
        reportingDate: normalizeReportingDateISO(reportingDate),
        transactionFlag: mappedFlag,
        numberOfMLRelatedSTRsReported: parseInt(numberOfMLRelatedSTRsReported, 10) || 0,
        numberOfTFRelatedSTRsReported: parseInt(numberOfTFRelatedSTRsReported, 10) || 0,
        numberOfPFRelatedSTRsReported: parseInt(numberOfPFRelatedSTRsReported, 10) || 0,
        numberOfTransactionsAbove15000: parseInt(numberOfTransactionsAbove15000, 10) || 0,
        totalValueOfTransactionsAbove15000: parseAmount(totalValueOfTransactionsAbove15000),
      },
    });

    res.status(201).json(newSuspiciousTransaction);
  } catch (error) {
    console.error("Failed to create a Suspicious Transaction:", error);
    res
      .status(500)
      .json({ message: "Failed to create a Suspicious Transaction!" });
  }
};

// Update a Suspicious Transaction
export const updateSuspiciousTransaction = async (req, res) => {
  const rowId = req.params.rowId;
  const {
    pspId,
    reportingDate,
    transactionFlag,
    numberOfMLRelatedSTRsReported,
    numberOfTFRelatedSTRsReported,
    numberOfPFRelatedSTRsReported,
    numberOfTransactionsAbove15000,
    totalValueOfTransactionsAbove15000,
  } = req.body;

  try {
    const userTokenUserType = req.userType;

    if (userTokenUserType !== "compliance" && userTokenUserType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const mappedFlag = mapTransactionFlag(transactionFlag);
    if (!mappedFlag) {
      return res.status(400).json({
        message:
          "Invalid Transaction Flag. Expected MLCFTFC01 (Suspicious) or MLCFTFC02 (Cash).",
      });
    }

    const updatedSuspiciousTransaction = await prisma.suspiciousTransaction.update({
      where: { rowId },
      data: {
        pspId: normalizePspId(pspId),
        reportingDate: normalizeReportingDateISO(reportingDate),
        transactionFlag: mappedFlag,
        numberOfMLRelatedSTRsReported: parseInt(numberOfMLRelatedSTRsReported, 10) || 0,
        numberOfTFRelatedSTRsReported: parseInt(numberOfTFRelatedSTRsReported, 10) || 0,
        numberOfPFRelatedSTRsReported: parseInt(numberOfPFRelatedSTRsReported, 10) || 0,
        numberOfTransactionsAbove15000: parseInt(numberOfTransactionsAbove15000, 10) || 0,
        totalValueOfTransactionsAbove15000: parseAmount(totalValueOfTransactionsAbove15000),
      },
    });

    res.status(202).json(updatedSuspiciousTransaction);
  } catch (error) {
    console.error("Failed to update a Suspicious Transaction:", error);
    res
      .status(500)
      .json({ message: "Failed to update a Suspicious Transaction!" });
  }
};

// Delete a Suspicious Transaction
export const deleteSuspiciousTransaction = async (req, res) => {
  const rowId = req.params.rowId;

  try {
    const userTokenUserType = req.userType;

    if (userTokenUserType !== "compliance" && userTokenUserType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    await prisma.suspiciousTransaction.delete({
      where: { rowId },
    });

    res
      .status(204)
      .json({ message: "Suspicious Transaction deleted successfully!" });
  } catch (error) {
    console.error("Failed to delete Suspicious Transaction:", error);
    res
      .status(500)
      .json({ message: "Failed to delete Suspicious Transaction!" });
  }
};

// Create Suspicious Transactions from CSV
export const createSuspiciousTransactionFromCSV = async (req, res) => {
  const filePath = req.file?.path ? path.resolve(req.file.path) : null;

  try {
    const userTokenUserType = req.userType;

    if (userTokenUserType !== "compliance" && userTokenUserType !== "superAdmin") {
      return res.status(403).json({ message: "Not Authorized!" });
    }

    if (!filePath) {
      return res.status(400).json({ message: "Please attach a CSV file to upload." });
    }

    const { normalizedHeaders, rows } = await parseCsvFile(filePath);

    const missingHeaders = findMissingHeaders(
      normalizedHeaders,
      REQUIRED_STR_COLUMNS
    );
    if (missingHeaders.length > 0) {
      return res.status(400).json({
        message: `CSV is missing required column(s): ${missingHeaders.join(", ")}.`,
      });
    }

    if (rows.length === 0) {
      return res.status(400).json({
        message: "The uploaded CSV file contains no data rows.",
      });
    }

    const createdRecords = [];
    const errors = [];
    let processedRows = 0;

    for (const { rowNumber, normalized } of rows) {
      let recordData;
      try {
        recordData = parseSuspiciousTransactionCsvRow(normalized);
        if (!recordData) continue; // skipped repeated header row
      } catch (validationErr) {
        processedRows += 1;
        errors.push({ rowNumber, reason: validationErr.message });
        continue;
      }

      processedRows += 1;
      try {
        const created = await prisma.suspiciousTransaction.create({
          data: recordData,
        });
        createdRecords.push(created);
      } catch (dbError) {
        console.error(
          `Failed to insert Suspicious Transaction on CSV row ${rowNumber}:`,
          dbError
        );
        errors.push({
          rowNumber,
          reason: "Database rejected this row. Please verify field values.",
        });
      }
    }

    if (processedRows === 0) {
      return res.status(400).json({
        message: "The uploaded CSV file contains no valid data rows.",
      });
    }

    if (createdRecords.length === 0 && errors.length > 0) {
      return res.status(400).json({
        message: `Import failed: 0 of ${processedRows} row(s) imported. ${errors.length} row(s) had errors.`,
        importedCount: 0,
        failedCount: errors.length,
        totalRows: processedRows,
        errors,
      });
    }

    if (errors.length > 0) {
      return res.status(207).json({
        message: `Partially imported: ${createdRecords.length} of ${processedRows} row(s) imported, ${errors.length} row(s) failed.`,
        importedCount: createdRecords.length,
        failedCount: errors.length,
        totalRows: processedRows,
        records: createdRecords,
        errors,
      });
    }

    return res.status(201).json({
      message: `CSV uploaded successfully. ${createdRecords.length} record(s) imported.`,
      importedCount: createdRecords.length,
      failedCount: 0,
      totalRows: processedRows,
      records: createdRecords,
    });
  } catch (error) {
    console.error("Failed to process Suspicious Transactions CSV file:", error);
    return res.status(500).json({
      message: "Failed to process the CSV file!",
    });
  } finally {
    safeDeleteFile(filePath);
  }
};
