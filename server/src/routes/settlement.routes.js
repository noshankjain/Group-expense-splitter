import express from "express";
import {
  getGroupBalances,
  createSettlement,
  getGroupSettlements,
} from "../controllers/settlement.controller.js";
import { validateCreateSettlement } from "../validators/expense.validator.js";
import { protect } from "../middleware/auth.middleware.js";

const router = express.Router({ mergeParams: true });

router.use(protect);

router.get("/balances", getGroupBalances);
router.post("/settlements", validateCreateSettlement, createSettlement);
router.get("/settlements", getGroupSettlements);

export default router;