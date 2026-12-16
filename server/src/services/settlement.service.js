export const calculateNetBalances = (memberIds, expenses, settlements = []) => {
  const balances = new Map();
  for (const id of memberIds) {
    balances.set(String(id), 0);
  }

  const add = (userId, delta) => {
    const key = String(userId);
    balances.set(key, (balances.get(key) || 0) + delta);
  };

  for (const exp of expenses) {
    add(exp.paidBy, exp.totalAmountPaise);
    for (const split of exp.splits) {
      add(split.userId, -split.amountPaise);
    }
  }

  for (const st of settlements) {
    add(st.fromUser, st.amountPaise);
    add(st.toUser, -st.amountPaise);
  }

  const zeroSumCheck = [...balances.values()].reduce((acc, v) => acc + v, 0);
  if (zeroSumCheck !== 0) {
    throw new Error(`Ledger invariant violated: net balance sum is ${zeroSumCheck}`);
  }

  return Object.fromEntries(balances);
};

export const simplifyDebts = (netBalances) => {
  const creditors = [];
  const debtors = [];

  for (const [userId, amount] of Object.entries(netBalances)) {
    if (amount > 0) creditors.push({ userId, amount });
    else if (amount < 0) debtors.push({ userId, amount: -amount });
  }

  const byDescAmount = (a, b) =>
    b.amount - a.amount || a.userId.localeCompare(b.userId);

  creditors.sort(byDescAmount);
  debtors.sort(byDescAmount);

  const transfers = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferAmount = Math.min(debtor.amount, creditor.amount);

    transfers.push({
      from: debtor.userId,
      to: creditor.userId,
      amountPaise: transferAmount,
    });

    debtor.amount -= transferAmount;
    creditor.amount -= transferAmount;

    if (debtor.amount === 0) i++;
    if (creditor.amount === 0) j++;
  }

  return transfers;
};