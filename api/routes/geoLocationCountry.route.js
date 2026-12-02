import express from "express";
import {
  createGeoLocationCountry,
  deleteGeoLocationCountry,
  getGeoLocationCountry,
  getGeoLocationCountryByDate,
  updateGeoLocationCountry,
} from "../controllers/geoLocationCountry.controller.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

router.post("/", verifyToken, createGeoLocationCountry);
router.get("/", verifyToken, getGeoLocationCountry);
router.get("/:reportingDate", verifyToken, getGeoLocationCountryByDate);
router.put("/:rowId", verifyToken, updateGeoLocationCountry);
router.delete("/:rowId", verifyToken, deleteGeoLocationCountry);

export default router;
