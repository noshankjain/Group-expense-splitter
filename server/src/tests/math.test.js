import test from "node:test";
import assert from "node:assert/strict";
import { computeSplits, rupeesToPaise } from "../services/split.service.js";
import {
  calculateNetBalances,
  simplifyDebts,
} from "../services/settlement.service.js";

test("rupeesToPaise converts cleanly and rejects >2 decimal places", () => {
  assert.equal(rupeesToPaise(19.99), 1999);
  assert.throws(() => rupeesToPaise(10.999), /2 decimal places/);
  assert.throws(() => rupeesToPaise(-5), /positive number/);
});

test("EQUAL split distributes indivisible remainder deterministically", () => {
  const splits = computeSplits({
    totalAmountPaise: 10000,
    splitType: "EQUAL",
    splitsInput: ["u3", "u1", "u2"],
    groupMemberIds: ["u1", "u2", "u3"],
  });

  assert.deepEqual(
    splits.map((s) => [s.userId, s.amountPaise]),
    [
      ["u1", 3334],
      ["u2", 3333],
      ["u3", 3333],
    ]
  );
});

test("PERCENTAGE split uses largest remainder to preserve total", () => {
  const splits = computeSplits({
    totalAmountPaise: 100,
    splitType: "PERCENTAGE",
    splitsInput: [
      { userId: "u1", percentage: 33.33 },
      { userId: "u2", percentage: 33.33 },
      { userId: "u3", percentage: 33.34 },
    ],
    groupMemberIds: ["u1", "u2", "u3"],
  });

  assert.deepEqual(
    splits.map((s) => s.amountPaise),
    [33, 33, 34]
  );
});

test("EXACT split throws when sum mismatches total", () => {
  assert.throws(
    () =>
      computeSplits({
        totalAmountPaise: 5000,
        splitType: "EXACT",
        splitsInput: [
          { userId: "u1", amountPaise: 2000 },
          { userId: "u2", amountPaise: 2500 },
        ],
        groupMemberIds: ["u1", "u2"],
      }),
    /must equal total/
  );
});

test("simplifyDebts collapses cyclic debts and respects settlements", () => {
  const expenses = [
    {
      paidBy: "A",
      totalAmountPaise: 50000,
      splits: [{ userId: "B", amountPaise: 50000 }],
    },
    {
      paidBy: "B",
      totalAmountPaise: 50000,
      splits: [{ userId: "C", amountPaise: 50000 }],
    },
    {
      paidBy: "C",
      totalAmountPaise: 20000,
      splits: [{ userId: "A", amountPaise: 20000 }],
    },
  ];

  const balances = calculateNetBalances(["A", "B", "C"], expenses, []);
  assert.deepEqual(balances, { A: 30000, B: 0, C: -30000 });

  const transfers = simplifyDebts(balances);
  assert.deepEqual(transfers, [{ from: "C", to: "A", amountPaise: 30000 }]);

  const afterSettlement = calculateNetBalances(["A", "B", "C"], expenses, [
    { fromUser: "C", toUser: "A", amountPaise: 30000 },
  ]);
  assert.deepEqual(simplifyDebts(afterSettlement), []);
});
test("EXACT split allows a participant with 0 paise", () => {
  const splits = computeSplits({
    totalAmountPaise: 5000,
    splitType: "EXACT",
    splitsInput: [
      { userId: "u1", amountPaise: 5000 },
      { userId: "u2", amountPaise: 0 },
    ],
    groupMemberIds: ["u1", "u2"],
  });

  assert.deepEqual(
    splits.map((s) => [s.userId, s.amountPaise]),
    [
      ["u1", 5000],
      ["u2", 0],
    ]
  );
});

test("EXACT split throws on duplicate participant", () => {
  assert.throws(
    () =>
      computeSplits({
        totalAmountPaise: 1000,
        splitType: "EXACT",
        splitsInput: [
          { userId: "u1", amountPaise: 600 },
          { userId: "u1", amountPaise: 400 },
        ],
        groupMemberIds: ["u1", "u2"],
      }),
    /Duplicate participant/
  );
});

test("simplifyDebts settles 4-person debt in at most N-1 transfers with every balance reaching zero", () => {
  const netBalances = { A: 4500, B: -3000, C: -500, D: -1000 };
  const transfers = simplifyDebts(netBalances);

  assert.ok(transfers.length <= 3, `Expected at most 3 transfers, got ${transfers.length}`);

  const remaining = { ...netBalances };
  for (const t of transfers) {
    remaining[t.from] += t.amountPaise;
    remaining[t.to] -= t.amountPaise;
  }

  for (const [userId, balance] of Object.entries(remaining)) {
    assert.equal(balance, 0, `Expected ${userId} to be settled to 0, got ${balance}`);
  }
});