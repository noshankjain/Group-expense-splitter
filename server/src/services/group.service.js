import Group from "../models/Group.js";
import Expense from "../models/Expense.js";
import Settlement from "../models/Settlement.js";
import { AppError } from "../middleware/error.middleware.js";
import { calculateNetBalances, simplifyDebts } from "./settlement.service.js";

export const assertGroupMember = async (groupId, userId) => {
  const group = await Group.findById(groupId);
  if (!group) {
    throw new AppError("Group not found", 404);
  }

  const isMember = group.members.some((memberId) => String(memberId) === String(userId));
  if (!isMember) {
    throw new AppError("You do not have access to this group", 403);
  }

  return group;
};

export const getGroupBalanceSummary = async (groupId) => {
  const group = await Group.findById(groupId).populate("members", "name email").lean();
  if (!group) {
    throw new AppError("Group not found", 404);
  }

  const [expenses, settlements] = await Promise.all([
    Expense.find({ groupId }).lean(),
    Settlement.find({ groupId }).lean(),
  ]);

  const memberMap = new Map(
    group.members.map((m) => [
      String(m._id),
      { id: String(m._id), name: m.name, email: m.email },
    ])
  );

  const memberIds = [...memberMap.keys()];
  const rawBalances = calculateNetBalances(memberIds, expenses, settlements);
  const rawTransfers = simplifyDebts(rawBalances);

  const balances = memberIds.map((id) => ({
    user: memberMap.get(id),
    netBalancePaise: rawBalances[id] || 0,
  }));

  const simplifiedDebts = rawTransfers.map((t) => ({
    from: memberMap.get(t.from),
    to: memberMap.get(t.to),
    amountPaise: t.amountPaise,
  }));

  const totalSpendPaise = expenses.reduce((sum, exp) => sum + exp.totalAmountPaise, 0);

  return {
    totalSpendPaise,
    balances,
    simplifiedDebts,
  };
};