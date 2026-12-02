import express from "express";
import {
  createGeoLocationBorder,
  deleteGeoLocationBorder,
  getGeoLocationBorder,
  getGeoLocationBorderByDate,
  updateGeoLocationBorder,
} from "../controllers/geoLocationBorder.controller.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

router.post("/", verifyToken, createGeoLocationBorder);
router.get("/", verifyToken, getGeoLocationBorder);
router.get("/:reportingDate", verifyToken, getGeoLocationBorderByDate);
router.put("/:rowId", verifyToken, updateGeoLocationBorder);
router.delete("/:rowId", verifyToken, deleteGeoLocationBorder);

export default router;
