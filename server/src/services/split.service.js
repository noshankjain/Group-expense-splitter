import { AppError } from "../middleware/error.middleware.js";

export const rupeesToPaise = (rupees) => {
  const num = Number(rupees);
  if (!Number.isFinite(num) || num <= 0) {
    throw new AppError("Amount must be a positive number", 400);
  }
  const scaled = num * 100;
  if (Math.abs(scaled - Math.round(scaled)) > 1e-6) {
    throw new AppError("Amount cannot have more than 2 decimal places", 400);
  }
  return Math.round(scaled);
};

const assertValidParticipants = (participantIds, groupMemberSet) => {
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    throw new AppError("At least one split participant is required", 400);
  }

  const seen = new Set();
  for (const rawId of participantIds) {
    const id = String(rawId);
    if (!groupMemberSet.has(id)) {
      throw new AppError(`User ${id} is not a member of this group`, 400);
    }
    if (seen.has(id)) {
      throw new AppError(`Duplicate participant ${id} in split`, 400);
    }
    seen.add(id);
  }
};

export const computeSplits = ({
  totalAmountPaise,
  splitType,
  splitsInput,
  groupMemberIds,
}) => {
  if (!Number.isInteger(totalAmountPaise) || totalAmountPaise <= 0) {
    throw new AppError("totalAmountPaise must be a positive integer", 400);
  }

  const groupMemberSet = new Set(groupMemberIds.map(String));

  if (splitType === "EQUAL") {
    const participantIds = splitsInput.map((item) =>
      typeof item === "string" ? item : item.userId
    );
    assertValidParticipants(participantIds, groupMemberSet);

    const sortedIds = [...participantIds].map(String).sort();
    const base = Math.floor(totalAmountPaise / sortedIds.length);
    const remainder = totalAmountPaise % sortedIds.length;

    return sortedIds.map((userId, index) => ({
      userId,
      amountPaise: base + (index < remainder ? 1 : 0),
      percentage: null,
    }));
  }

  if (splitType === "EXACT") {
    assertValidParticipants(
      splitsInput.map((s) => s.userId),
      groupMemberSet
    );

    let sum = 0;
    const normalized = splitsInput.map((s) => {
      const amountPaise =
        s.amountPaise !== undefined
          ? Number(s.amountPaise)
          : Math.round(Number(s.amount) * 100);

      if (!Number.isInteger(amountPaise) || amountPaise < 0) {
        throw new AppError("Exact split amounts must be non-negative integers", 400);
      }
      sum += amountPaise;
      return { userId: String(s.userId), amountPaise, percentage: null };
    });

    if (sum !== totalAmountPaise) {
      throw new AppError(
        `Exact split sum (${sum} paise) must equal total (${totalAmountPaise} paise)`,
        400
      );
    }

    return normalized;
  }

  if (splitType === "PERCENTAGE") {
    assertValidParticipants(
      splitsInput.map((s) => s.userId),
      groupMemberSet
    );

    let totalBps = 0;
    const rows = splitsInput.map((s) => {
      const pct = Number(s.percentage);
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
        throw new AppError("Percentages must be between 0 and 100", 400);
      }
      const bps = Math.round(pct * 100);
      if (Math.abs(pct * 100 - bps) > 1e-6) {
        throw new AppError("Percentages can have at most 2 decimal places", 400);
      }
      totalBps += bps;
      const exact = (totalAmountPaise * bps) / 10000;
      const floor = Math.floor(exact);
      return {
        userId: String(s.userId),
        percentage: pct,
        amountPaise: floor,
        fraction: exact - floor,
      };
    });

    if (totalBps !== 10000) {
      throw new AppError(
        `Percentages must sum to 100% (got ${(totalBps / 100).toFixed(2)}%)`,
        400
      );
    }

    const allocated = rows.reduce((acc, r) => acc + r.amountPaise, 0);
    let leftover = totalAmountPaise - allocated;

    const order = [...rows].sort((a, b) => {
      if (b.fraction !== a.fraction) return b.fraction - a.fraction;
      return a.userId.localeCompare(b.userId);
    });

    for (let i = 0; i < leftover; i++) {
      order[i].amountPaise += 1;
    }

    return rows.map(({ userId, amountPaise, percentage }) => ({
      userId,
      amountPaise,
      percentage,
    }));
  }

  throw new AppError(`Unsupported splitType: ${splitType}`, 400);
};