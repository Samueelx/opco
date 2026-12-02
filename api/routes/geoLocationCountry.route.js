import express from "express";
import {
  createGeoLocationCountry,
  getGeoLocationCountry,
  getGeoLocationCountryByDate,
} from "../controllers/geoLocationCountry.controller.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

router.post("/", verifyToken, createGeoLocationCountry);
router.get("/", verifyToken, getGeoLocationCountry);
router.get("/:reportingDate", verifyToken, getGeoLocationCountryByDate);

export default router;
