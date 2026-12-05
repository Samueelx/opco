import prisma from "../lib/prisma.js";
import {
  getReportingDateVariants,
  normalizeReportingDateISO,
} from "../utils/utils.js";

const DEFAULT_PSP_ID = "0800002";

export const createGeoLocationBorder = async (req, res) => {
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
      borderPoint: String(item.borderPoint || "").trim(),
      agentType: String(item.agentType || "").trim(),
      transactionType: String(item.transactionType || "").trim(),
      numberOfTransactions: item.numberOfTransactions != null && item.numberOfTransactions !== ""
        ? parseInt(String(item.numberOfTransactions).replace(/,/g, ""), 10)
        : null,
      valueOfTransactions: item.valueOfTransactions != null && item.valueOfTransactions !== ""
        ? parseFloat(String(item.valueOfTransactions).replace(/,/g, ""))
        : null,
    }));

    const result = await prisma.geoLocationBorder.createMany({
      data: formattedData,
    });

    res.status(201).json({
      message: "Geographical Location Border data created successfully",
      count: result.count,
    });
  } catch (error) {
    console.error("Error creating Geographical Location Border data:", error);
    res.status(500).json({ message: "Failed to create Geographical Location Border data" });
  }
};

export const getGeoLocationBorder = async (req, res) => {
  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const { reportingDate } = req.query;
    const where = reportingDate
      ? { reportingDate: { in: getReportingDateVariants(reportingDate) } }
      : {};

    const data = await prisma.geoLocationBorder.findMany({ where });
    res.status(200).json(data);
  } catch (error) {
    console.error("Error fetching Geographical Location Border data:", error);
    res.status(500).json({ message: "Failed to fetch Geographical Location Border data" });
  }
};

export const getGeoLocationBorderByDate = async (req, res) => {
  const date = req.params.reportingDate;

  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const data = await prisma.geoLocationBorder.findMany({
      where: {
        reportingDate: { in: getReportingDateVariants(date) },
      },
    });
    res.status(200).json(data);
  } catch (error) {
    console.error("Error fetching Geographical Location Border data by date:", error);
    res.status(500).json({ message: "Failed to fetch Geographical Location Border data" });
  }
};

export const updateGeoLocationBorder = async (req, res) => {
  const { rowId } = req.params;
  const {
    pspId,
    reportingDate,
    borderPoint,
    agentType,
    transactionType,
    numberOfTransactions,
    valueOfTransactions,
  } = req.body;

  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const updated = await prisma.geoLocationBorder.update({
      where: { rowId },
      data: {
        pspId,
        reportingDate: normalizeReportingDateISO(reportingDate),
        borderPoint,
        agentType,
        transactionType,
        numberOfTransactions:
          numberOfTransactions !== "" && numberOfTransactions != null
            ? parseInt(numberOfTransactions, 10)
            : null,
        valueOfTransactions:
          valueOfTransactions !== "" && valueOfTransactions != null
            ? parseFloat(valueOfTransactions)
            : null,
      },
    });

    res.status(200).json(updated);
  } catch (error) {
    console.error("Error updating Geographical Location Border data:", error);
    res
      .status(500)
      .json({ message: "Failed to update Geographical Location Border record!" });
  }
};

export const deleteGeoLocationBorder = async (req, res) => {
  const { rowId } = req.params;

  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    await prisma.geoLocationBorder.delete({
      where: { rowId },
    });

    res
      .status(200)
      .json({ message: "Geographical Location Border record deleted successfully!" });
  } catch (error) {
    console.error("Error deleting Geographical Location Border data:", error);
    res
      .status(500)
      .json({ message: "Failed to delete Geographical Location Border record!" });
  }
};
