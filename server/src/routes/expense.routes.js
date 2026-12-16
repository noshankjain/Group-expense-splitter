import express from "express";
import {
  createExpense,
  getGroupExpenses,
  deleteExpense,
} from "../controllers/expense.controller.js";
import { validateCreateExpense } from "../validators/expense.validator.js";
import { protect } from "../middleware/auth.middleware.js";

const router = express.Router({ mergeParams: true });

router.use(protect);

router.post("/", validateCreateExpense, createExpense);
router.get("/", getGroupExpenses);
router.delete("/:expenseId", deleteExpense);

export default router;