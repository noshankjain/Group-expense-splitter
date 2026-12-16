import Settlement from "../models/Settlement.js";
import { AppError } from "../middleware/error.middleware.js";
import { assertGroupMember, getGroupBalanceSummary } from "../services/group.service.js";
import { rupeesToPaise } from "../services/split.service.js";

export const getGroupBalances = async (req, res) => {
  const group = await assertGroupMember(req.params.groupId, req.user._id);
  const summary = await getGroupBalanceSummary(group._id);

  res.json({
    success: true,
    data: summary,
  });
};

export const createSettlement = async (req, res) => {
  const group = await assertGroupMember(req.params.groupId, req.user._id);
  const { fromUser, toUser, amount, amountPaise, note } = req.body;

  const memberSet = new Set(group.members.map(String));
  if (!memberSet.has(String(fromUser)) || !memberSet.has(String(toUser))) {
    throw new AppError("Both settlement users must be members of this group", 400);
  }

  const resolvedAmountPaise =
    amountPaise !== undefined ? Number(amountPaise) : rupeesToPaise(amount);

  if (!Number.isInteger(resolvedAmountPaise) || resolvedAmountPaise <= 0) {
    throw new AppError("Settlement amount must be a positive integer in paise", 400);
  }

  const settlement = await Settlement.create({
    groupId: group._id,
    fromUser,
    toUser,
    amountPaise: resolvedAmountPaise,
    note,
  });

  await settlement.populate("fromUser", "name email");
  await settlement.populate("toUser", "name email");

  res.status(201).json({
    success: true,
    data: { settlement },
  });
};

export const getGroupSettlements = async (req, res) => {
  const group = await assertGroupMember(req.params.groupId, req.user._id);

  const settlements = await Settlement.find({ groupId: group._id })
    .populate("fromUser", "name email")
    .populate("toUser", "name email")
    .sort({ settledAt: -1, createdAt: -1 });

  res.json({
    success: true,
    data: { settlements },
  });
};