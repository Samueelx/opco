import express from "express";
import { verifyToken } from "../middleware/verifyToken.js";
import { handleCsvUpload } from "../utils/csvUpload.js";
import {
  createSuspiciousTransaction,
  createSuspiciousTransactionFromCSV,
  deleteSuspiciousTransaction,
  getSuspiciousTransaction,
  getSuspiciousTransactions,
  updateSuspiciousTransaction,
} from "../controllers/suspiciousTransactions.controller.js";

const suspiciousTransactionsRouter = express.Router();

suspiciousTransactionsRouter.post(
  "/upload-csv",
  verifyToken,
  handleCsvUpload,
  createSuspiciousTransactionFromCSV
);

suspiciousTransactionsRouter.get("/", verifyToken, getSuspiciousTransactions);

suspiciousTransactionsRouter.get(
  "/:reportingDate",
  verifyToken,
  getSuspiciousTransaction
);

suspiciousTransactionsRouter.post("/", verifyToken, createSuspiciousTransaction);

suspiciousTransactionsRouter.put(
  "/:rowId",
  verifyToken,
  updateSuspiciousTransaction
);

suspiciousTransactionsRouter.delete(
  "/:rowId",
  verifyToken,
  deleteSuspiciousTransaction
);

export default suspiciousTransactionsRouter;
