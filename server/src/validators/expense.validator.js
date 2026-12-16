import mongoose from "mongoose";
import { EXPENSE_CATEGORIES, SPLIT_TYPES } from "../models/Expense.js";
import { AppError } from "../middleware/error.middleware.js";

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(String(id));

export const validateCreateExpense = (req, res, next) => {
  const { description, category, amount, totalAmountPaise, paidBy, splitType, splits, expenseDate } = req.body;

  if (!description || typeof description !== "string" || description.trim().length === 0 || description.trim().length > 120) {
    throw new AppError("Description is required and must be at most 120 characters", 400);
  }
  if (category !== undefined && !EXPENSE_CATEGORIES.includes(category)) {
    throw new AppError(`Category must be one of: ${EXPENSE_CATEGORIES.join(", ")}`, 400);
  }
  if (amount === undefined && totalAmountPaise === undefined) {
    throw new AppError("Either amount (in rupees) or totalAmountPaise is required", 400);
  }
  if (!paidBy || !isValidObjectId(paidBy)) {
    throw new AppError("A valid paidBy user ID is required", 400);
  }
  if (!splitType || !SPLIT_TYPES.includes(splitType)) {
    throw new AppError(`splitType must be one of: ${SPLIT_TYPES.join(", ")}`, 400);
  }
  if (!Array.isArray(splits) || splits.length === 0) {
    throw new AppError("At least one split entry is required", 400);
  }
  for (const item of splits) {
    const uid = typeof item === "string" ? item : item?.userId;
    if (!uid || !isValidObjectId(uid)) {
      throw new AppError("Every split entry must reference a valid userId", 400);
    }
  }
  if (expenseDate !== undefined && Number.isNaN(Date.parse(expenseDate))) {
    throw new AppError("Invalid expenseDate format", 400);
  }

  req.body.description = description.trim();
  next();
};

export const validateCreateSettlement = (req, res, next) => {
  const { fromUser, toUser, amount, amountPaise, note } = req.body;

  if (!fromUser || !isValidObjectId(fromUser)) {
    throw new AppError("A valid fromUser ID is required", 400);
  }
  if (!toUser || !isValidObjectId(toUser)) {
    throw new AppError("A valid toUser ID is required", 400);
  }
  if (String(fromUser) === String(toUser)) {
    throw new AppError("fromUser and toUser cannot be the same person", 400);
  }
  if (amount === undefined && amountPaise === undefined) {
    throw new AppError("Either amount (in rupees) or amountPaise is required", 400);
  }
  if (note !== undefined && (typeof note !== "string" || note.trim().length > 120)) {
    throw new AppError("Note must be at most 120 characters", 400);
  }

  req.body.note = note ? note.trim() : "";
  next();
};