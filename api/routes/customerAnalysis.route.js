import express from "express";
import {
  createCustomerAnalysis,
  deleteCustomerAnalysis,
  getCustomerAnalysis,
  getCustomerAnalysisByDate,
  updateCustomerAnalysis,
} from "../controllers/customerAnalysis.controller.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

router.post("/", verifyToken, createCustomerAnalysis);
router.get("/", verifyToken, getCustomerAnalysis);
router.get("/:reportingDate", verifyToken, getCustomerAnalysisByDate);
router.put("/:rowId", verifyToken, updateCustomerAnalysis);
router.delete("/:rowId", verifyToken, deleteCustomerAnalysis);

export default router;
