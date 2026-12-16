import mongoose from "mongoose";
import Expense, { EXPENSE_CATEGORIES } from "../models/Expense.js";
import { AppError } from "../middleware/error.middleware.js";
import { assertGroupMember } from "../services/group.service.js";
import { computeSplits, rupeesToPaise } from "../services/split.service.js";

export const createExpense = async (req, res) => {
  const group = await assertGroupMember(req.params.groupId, req.user._id);
  const { description, category, amount, totalAmountPaise, paidBy, splitType, splits, expenseDate } = req.body;

  const payerInGroup = group.members.some((m) => String(m) === String(paidBy));
  if (!payerInGroup) {
    throw new AppError("Payer must be a member of this group", 400);
  }

  const resolvedTotalPaise =
    totalAmountPaise !== undefined ? Number(totalAmountPaise) : rupeesToPaise(amount);

  const computedSplits = computeSplits({
    totalAmountPaise: resolvedTotalPaise,
    splitType,
    splitsInput: splits,
    groupMemberIds: group.members,
  });

  const expense = await Expense.create({
    groupId: group._id,
    description,
    category: category || "Other",
    totalAmountPaise: resolvedTotalPaise,
    paidBy,
    splitType,
    splits: computedSplits,
    ...(expenseDate ? { expenseDate: new Date(expenseDate) } : {}),
  });

  await expense.populate("paidBy", "name email");
  await expense.populate("splits.userId", "name email");

  res.status(201).json({
    success: true,
    data: { expense },
  });
};

export const getGroupExpenses = async (req, res) => {
  const group = await assertGroupMember(req.params.groupId, req.user._id);
  const { category, paidBy } = req.query;

  const filter = { groupId: group._id };

  if (category) {
    if (!EXPENSE_CATEGORIES.includes(category)) {
      throw new AppError(`Invalid category filter: ${category}`, 400);
    }
    filter.category = category;
  }

  if (paidBy) {
    if (!mongoose.Types.ObjectId.isValid(paidBy)) {
      throw new AppError("Invalid paidBy filter ID", 400);
    }
    filter.paidBy = paidBy;
  }

  const expenses = await Expense.find(filter)
    .populate("paidBy", "name email")
    .populate("splits.userId", "name email")
    .sort({ expenseDate: -1, createdAt: -1 });

  res.json({
    success: true,
    data: { expenses },
  });
};

export const deleteExpense = async (req, res) => {
  const group = await assertGroupMember(req.params.groupId, req.user._id);

  const deleted = await Expense.findOneAndDelete({
    _id: req.params.expenseId,
    groupId: group._id,
  });

  if (!deleted) {
    throw new AppError("Expense not found in this group", 404);
  }

  res.json({
    success: true,
    data: { deletedId: deleted._id },
  });
};