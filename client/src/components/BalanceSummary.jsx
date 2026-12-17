import { useState } from "react";
import { formatPaise } from "../utils/currency";

const BalanceSummary = ({ balances, simplifiedDebts, settlements, onSettle }) => {
  const [activeKey, setActiveKey] = useState(null);
  const [note, setNote] = useState("");
  const [settling, setSettling] = useState(false);

  const handleConfirm = async (debt) => {
    setSettling(true);
    try {
      await onSettle({
        fromUser: debt.from.id,
        toUser: debt.to.id,
        amountPaise: debt.amountPaise,
        note: note.trim() || "Settled in SplitLedger",
      });
      setActiveKey(null);
      setNote("");
    } finally {
      setSettling(false);
    }
  };

  return (
    <div className="stack-lg">
      <div className="grid-two">
        <section className="card">
          <h3>Member Net Balances</h3>
          <p className="muted">Positive means owed money; negative means owes the group.</p>
          <div className="ledger-list">
            {balances.map((item) => {
              const cls =
                item.netBalancePaise > 0
                  ? "amount-positive"
                  : item.netBalancePaise < 0
                    ? "amount-negative"
                    : "muted";
              const label =
                item.netBalancePaise > 0
                  ? `Gets back ${formatPaise(item.netBalancePaise)}`
                  : item.netBalancePaise < 0
                    ? `Owes ${formatPaise(Math.abs(item.netBalancePaise))}`
                    : "Settled up";

              return (
                <div key={item.user.id} className="ledger-row">
                  <div>
                    <strong>{item.user.name}</strong>
                    <div className="subtext">{item.user.email}</div>
                  </div>
                  <span className={cls}>{label}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card">
          <h3>Simplified Settlements</h3>
          <p className="muted">Minimum transfers calculated to settle the entire group.</p>

          {simplifiedDebts.length === 0 ? (
            <div className="empty-box">All balances are settled.</div>
          ) : (
            <div className="ledger-list">
              {simplifiedDebts.map((debt) => {
                const key = `${debt.from.id}-${debt.to.id}`;
                const isConfirming = activeKey === key;

                return (
                  <div key={key} className="settlement-item">
                    <div className="ledger-row">
                      <div>
                        <strong>{debt.from.name}</strong> pays <strong>{debt.to.name}</strong>
                      </div>
                      <div className="row-actions">
                        <span className="amount-negative">{formatPaise(debt.amountPaise)}</span>
                        {!isConfirming && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              setActiveKey(key);
                              setNote("");
                            }}
                          >
                            Mark as Paid
                          </button>
                        )}
                      </div>
                    </div>

                    {isConfirming && (
                      <div className="confirm-bar">
                        <input
                          type="text"
                          maxLength={120}
                          placeholder="Optional note (e.g., Paid via UPI)"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={settling}
                          onClick={() => handleConfirm(debt)}
                        >
                          {settling ? "Recording..." : "Confirm"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={settling}
                          onClick={() => setActiveKey(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section className="card">
        <h3>Settlement History</h3>
        {settlements.length === 0 ? (
          <div className="empty-box">No settlements recorded yet.</div>
        ) : (
          <div className="ledger-list">
            {settlements.map((st) => (
              <div key={st._id} className="ledger-row">
                <div>
                  <strong>{st.fromUser?.name}</strong> paid <strong>{st.toUser?.name}</strong>
                  <div className="subtext">
                    {new Date(st.settledAt).toLocaleDateString("en-IN")}
                    {st.note ? ` · ${st.note}` : ""}
                  </div>
                </div>
                <span className="amount-positive">{formatPaise(st.amountPaise)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default BalanceSummary;