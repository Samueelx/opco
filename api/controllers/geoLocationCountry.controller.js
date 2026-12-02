import prisma from "../lib/prisma.js";
import {
  getReportingDateVariants,
  normalizeReportingDateISO,
} from "../utils/utils.js";

export const createGeoLocationCountry = async (req, res) => {
  const data = req.body;

  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const formattedData = data.map((item) => ({
      ...item,
      reportingDate: normalizeReportingDateISO(item.reportingDate),
      numberOfInflows: parseInt(item.numberOfInflows, 10),
      valueOfInflows: parseFloat(item.valueOfInflows),
      numberOfOutflows: parseInt(item.numberOfOutflows, 10),
      valueOfOutflows: parseFloat(item.valueOfOutflows),
    }));

    const result = await prisma.geoLocationCountry.createMany({
      data: formattedData,
    });

    res.status(201).json({
      message: "Geographical Location Country data created successfully",
      count: result.count,
    });
  } catch (error) {
    console.error("Error creating Geographical Location Country data:", error);
    res.status(500).json({ message: "Failed to create Geographical Location Country data" });
  }
};

export const getGeoLocationCountry = async (req, res) => {
  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const { reportingDate } = req.query;
    const where = reportingDate
      ? { reportingDate: { in: getReportingDateVariants(reportingDate) } }
      : {};

    const data = await prisma.geoLocationCountry.findMany({ where });
    res.status(200).json(data);
  } catch (error) {
    console.error("Error fetching Geographical Location Country data:", error);
    res.status(500).json({ message: "Failed to fetch Geographical Location Country data" });
  }
};

export const getGeoLocationCountryByDate = async (req, res) => {
  const date = req.params.reportingDate;

  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const data = await prisma.geoLocationCountry.findMany({
      where: {
        reportingDate: { in: getReportingDateVariants(date) },
      },
    });
    res.status(200).json(data);
  } catch (error) {
    console.error("Error fetching Geographical Location Country data by date:", error);
    res.status(500).json({ message: "Failed to fetch Geographical Location Country data" });
  }
};

export const updateGeoLocationCountry = async (req, res) => {
  const { rowId } = req.params;
  const {
    pspId,
    reportingDate,
    countryOfInterest,
    numberOfInflows,
    valueOfInflows,
    numberOfOutflows,
    valueOfOutflows,
  } = req.body;

  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    const updated = await prisma.geoLocationCountry.update({
      where: { rowId },
      data: {
        pspId,
        reportingDate: normalizeReportingDateISO(reportingDate),
        countryOfInterest,
        numberOfInflows: parseInt(numberOfInflows, 10),
        valueOfInflows: parseFloat(valueOfInflows),
        numberOfOutflows: parseInt(numberOfOutflows, 10),
        valueOfOutflows: parseFloat(valueOfOutflows),
      },
    });

    res.status(200).json(updated);
  } catch (error) {
    console.error("Error updating Geographical Location Country data:", error);
    res
      .status(500)
      .json({ message: "Failed to update Geographical Location Country record!" });
  }
};

export const deleteGeoLocationCountry = async (req, res) => {
  const { rowId } = req.params;

  try {
    if (req.userType !== "compliance" && req.userType !== "superAdmin")
      return res.status(403).json({ message: "Not Authorized!" });

    await prisma.geoLocationCountry.delete({
      where: { rowId },
    });

    res
      .status(200)
      .json({ message: "Geographical Location Country record deleted successfully!" });
  } catch (error) {
    console.error("Error deleting Geographical Location Country data:", error);
    res
      .status(500)
      .json({ message: "Failed to delete Geographical Location Country record!" });
  }
};
