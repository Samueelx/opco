import express from "express";
import {
  createCustomerAnalysis,
  getCustomerAnalysis,
  getCustomerAnalysisByDate,
} from "../controllers/customerAnalysis.controller.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

router.post("/", verifyToken, createCustomerAnalysis);
router.get("/", verifyToken, getCustomerAnalysis);
router.get("/:reportingDate", verifyToken, getCustomerAnalysisByDate);

export default router;
