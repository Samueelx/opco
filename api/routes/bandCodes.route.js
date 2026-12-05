import express from "express";

import { verifyToken } from "../middleware/verifyToken.js";
import {
  createBandCodesFromCSV,
  deleteTariff,
  getBandCode,
  getBandCodes,
} from "../controllers/bandCodes.controller.js";

const bandCodesRouter = express.Router();

bandCodesRouter.get("/", verifyToken, getBandCodes);
bandCodesRouter.get("/:id", verifyToken, getBandCode);
bandCodesRouter.post("/", verifyToken, createBandCodesFromCSV);
bandCodesRouter.delete('/:id', verifyToken, deleteTariff )

export default bandCodesRouter;
