import prisma from "../lib/prisma.js";
import {
  getReportingDateVariants,
  normalizeReportingDateISO,
  parseAmount,
} from "../utils/utils.js";

const DEFAULT_PSP_ID = "0800002";

const parseIntSafe = (value) => {
  if (typeof value === "string") {
    return parseInt(value.replace(/,/g, "").trim(), 10) || 0;
  }
  return parseInt(value, 10) || 0;
};

export const createCustomerAnalysis = async (req, res) => {
  const payload = Array.isArray(req.body) ? req.body : [req.body];

  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    if (payload.length === 0) {
      return res.status(400).json({ message: "No records provided!" });
    }

    const formattedData = payload.map((item) => ({
      pspId: (item.pspId && String(item.pspId).trim()) || DEFAULT_PSP_ID,
      reportingDate: normalizeReportingDateISO(item.reportingDate),
      customerType: String(item.customerType || "").trim(),
      customerCategory: String(item.customerCategory || "").trim(),
      transactionType: String(item.transactionType || "").trim(),
      numberOfCustomers: parseIntSafe(item.numberOfCustomers),
      numberOfTransactions: parseIntSafe(item.numberOfTransactions),
      valueOfTransactions: parseAmount(item.valueOfTransactions),
    }));

    const result = await prisma.customerAnalysis.createMany({
      data: formattedData,
    });

    res.status(201).json({
      message: "Customer Analysis data created successfully",
      count: result.count,
    });
  } catch (error) {
    console.error("Error creating Customer Analysis data:", error);
    res.status(500).json({ message: "Failed to create Customer Analysis data" });
  }
};

export const getCustomerAnalysis = async (req, res) => {
  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const { reportingDate } = req.query;
    const where = reportingDate
      ? { reportingDate: { in: getReportingDateVariants(reportingDate) } }
      : {};

    const analysisData = await prisma.customerAnalysis.findMany({ where });
    res.status(200).json(analysisData);
  } catch (error) {
    console.error("Error fetching Customer Analysis data:", error);
    res.status(500).json({ message: "Failed to fetch Customer Analysis data" });
  }
};

export const getCustomerAnalysisByDate = async (req, res) => {
  const date = req.params.reportingDate;

  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const analysisData = await prisma.customerAnalysis.findMany({
      where: {
        reportingDate: { in: getReportingDateVariants(date) },
      },
    });
    res.status(200).json(analysisData);
  } catch (error) {
    console.error("Error fetching Customer Analysis data by date:", error);
    res.status(500).json({ message: "Failed to fetch Customer Analysis data" });
  }
};

export const updateCustomerAnalysis = async (req, res) => {
  const { rowId } = req.params;
  const {
    pspId,
    reportingDate,
    customerType,
    customerCategory,
    transactionType,
    numberOfCustomers,
    numberOfTransactions,
    valueOfTransactions,
  } = req.body;

  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const updated = await prisma.customerAnalysis.update({
      where: { rowId },
      data: {
        pspId,
        reportingDate: normalizeReportingDateISO(reportingDate),
        customerType,
        customerCategory,
        transactionType,
        numberOfCustomers: parseInt(numberOfCustomers, 10),
        numberOfTransactions: parseInt(numberOfTransactions, 10),
        valueOfTransactions: parseFloat(valueOfTransactions),
      },
    });

    res.status(200).json(updated);
  } catch (error) {
    console.error("Error updating Customer Analysis data:", error);
    res.status(500).json({ message: "Failed to update Customer Analysis record!" });
  }
};

export const deleteCustomerAnalysis = async (req, res) => {
  const { rowId } = req.params;

  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    await prisma.customerAnalysis.delete({
      where: { rowId },
    });

    res.status(200).json({ message: "Customer Analysis record deleted successfully!" });
  } catch (error) {
    console.error("Error deleting Customer Analysis data:", error);
    res.status(500).json({ message: "Failed to delete Customer Analysis record!" });
  }
};
