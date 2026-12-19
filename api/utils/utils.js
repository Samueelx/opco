const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTH_INDEX = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

export const parseAmount = (value) => {
  if (typeof value === "string") {
    return parseFloat(value.replace(/,/g, "")) || 0;
  }
  return parseFloat(value) || 0;
};

export function formatDateToIncidentDateFormat(reportingDate) {
  if (!reportingDate) {
    return;
  }
  const [yearPart, monthPart, dayPart] = reportingDate.split("-");
  const month = MONTHS[Number(monthPart) - 1];
  if (!month || !dayPart || !yearPart) return reportingDate;

  return `${dayPart.padStart(2, "0")}-${month}-${yearPart}`;
}

export function normalizeReportingDateISO(value) {
  if (!value) return "";
  const trimmed = String(value).replace(/^\uFEFF/, "").trim();

  // Already YYYY-MM-DD or YYYY/MM/DD (or ISO timestamp starting with YYYY-MM-DD)
  const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  // DD-Mon-YYYY, DD/Mon/YYYY, DD Mon YYYY (or 2-digit year)
  const monMatch = trimmed.match(/^(\d{1,2})[-\s/]([A-Za-z]{3})[-\s/](\d{2,4})$/);
  if (monMatch) {
    const [, day, mon, yr] = monMatch;
    const month = MONTH_INDEX[mon.toLowerCase()];
    if (month) {
      const year = yr.length === 2 ? `20${yr}` : yr;
      return `${year}-${month}-${day.padStart(2, "0")}`;
    }
  }

  // DD/MM/YYYY, DD/MM/YY, DD-MM-YYYY, or DD-MM-YY
  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmyMatch) {
    const [, day, month, yr] = dmyMatch;
    const year = yr.length === 2 ? `20${yr}` : yr;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  return trimmed;
}

export function isValidISODate(iso) {
  if (typeof iso !== "string") return false;
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

export function getReportingDateVariants(value) {
  if (!value) return [];
  const trimmed = String(value).trim();
  const iso = normalizeReportingDateISO(trimmed);
  const variants = new Set([trimmed]);
  if (iso) {
    variants.add(iso);
    const incidentFormat = formatDateToIncidentDateFormat(iso);
    if (incidentFormat) {
      variants.add(incidentFormat);
    }
  }
  return Array.from(variants);
}