import { useState } from "react";
import axiosClient, { getApiError } from "../api/axiosClient";
import { formatPaise, parseRupeesToPaise } from "../utils/currency";

const CATEGORIES = ["Food", "Travel", "Stay", "Utilities", "Shopping", "Other"];
const SPLIT_TYPES = ["EQUAL", "EXACT", "PERCENTAGE"];

const parsePctToBps = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 100) return null;
  const scaled = num * 100;
  if (Math.abs(scaled - Math.round(scaled)) > 1e-6) return null;
  return Math.round(scaled);
};

const AddExpenseModal = ({ groupId, members, currentUserId, onClose, onCreated }) => {
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Food");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState(
    members.some((m) => m._id === currentUserId) ? currentUserId : members[0]?._id || ""
  );
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [splitType, setSplitType] = useState("EQUAL");
  const [selectedIds, setSelectedIds] = useState(members.map((m) => m._id));
  const [exactValues, setExactValues] = useState(
    Object.fromEntries(members.map((m) => [m._id, ""]))
  );
  const [pctValues, setPctValues] = useState(
    Object.fromEntries(members.map((m) => [m._id, ""]))
  );
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const totalPaise = parseRupeesToPaise(amount);
  const hasValidTotal = totalPaise !== null && totalPaise > 0;

  const toggleMember = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const evaluateSplit = () => {
    if (!hasValidTotal) {
      return { valid: false, message: "Enter a valid amount (up to 2 decimal places)." };
    }

    if (splitType === "EQUAL") {
      if (selectedIds.length === 0) {
        return { valid: false, message: "Select at least one participant." };
      }
      const base = Math.floor(totalPaise / selectedIds.length);
      return {
        valid: true,
        message: `${formatPaise(base)} / person across ${selectedIds.length} member(s)`,
        splitsPayload: selectedIds,
      };
    }

    if (splitType === "EXACT") {
      const entries = [];
      let sumPaise = 0;

      for (const m of members) {
        const raw = String(exactValues[m._id] ?? "").trim();
        if (raw === "") continue;
        const paise = parseRupeesToPaise(raw);
        if (paise === null) {
          return { valid: false, message: `Invalid amount for ${m.name}.` };
        }
        sumPaise += paise;
        entries.push({ userId: m._id, amountPaise: paise });
      }

      if (entries.length === 0) {
        return { valid: false, message: "Enter at least one exact share." };
      }

      const diff = totalPaise - sumPaise;
      if (diff !== 0) {
        return {
          valid: false,
          message:
            diff > 0
              ? `Remaining to allocate: ${formatPaise(diff)}`
              : `Exceeds total by: ${formatPaise(Math.abs(diff))}`,
        };
      }

      return {
        valid: true,
        message: `Exact split matches ${formatPaise(totalPaise)}`,
        splitsPayload: entries,
      };
    }

    const entries = [];
    let sumBps = 0;

    for (const m of members) {
      const raw = String(pctValues[m._id] ?? "").trim();
      if (raw === "") continue;
      const bps = parsePctToBps(raw);
      if (bps === null) {
        return { valid: false, message: `Invalid percentage for ${m.name}.` };
      }
      sumBps += bps;
      entries.push({ userId: m._id, percentage: Number(raw) });
    }

    if (entries.length === 0) {
      return { valid: false, message: "Enter percentages totaling 100%." };
    }

    const diffBps = 10000 - sumBps;
    if (diffBps !== 0) {
      return {
        valid: false,
        message:
          diffBps > 0
            ? `Remaining percentage: ${(diffBps / 100).toFixed(2)}%`
            : `Exceeds 100% by: ${(Math.abs(diffBps) / 100).toFixed(2)}%`,
      };
    }

    return {
      valid: true,
      message: "Percentage split totals 100.00%",
      splitsPayload: entries,
    };
  };

  const splitCheck = evaluateSplit();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!splitCheck.valid) return;

    setError("");
    setSubmitting(true);
    try {
      await axiosClient.post(`/groups/${groupId}/expenses`, {
        description: description.trim(),
        category,
        totalAmountPaise: totalPaise,
        paidBy,
        splitType,
        splits: splitCheck.splitsPayload,
        expenseDate,
      });
      onCreated();
      onClose();
    } catch (err) {
      setError(getApiError(err, "Failed to save expense"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Add Expense</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="stack">
          <label className="field">
            <span>Description</span>
            <input
              type="text"
              required
              maxLength={120}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Dinner at Baga Beach"
            />
          </label>

          <div className="form-row">
            <label className="field">
              <span>Amount (₹)</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
              />
            </label>

            <label className="field">
              <span>Category</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="form-row">
            <label className="field">
              <span>Paid By</span>
              <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
                {members.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Date</span>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
              />
            </label>
          </div>

          <div className="field">
            <span>Split Method</span>
            <div className="segmented">
              {SPLIT_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={splitType === type ? "seg-btn active" : "seg-btn"}
                  onClick={() => setSplitType(type)}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div className="split-box">
            {members.map((m) => (
              <div key={m._id} className="split-row">
                {splitType === "EQUAL" ? (
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(m._id)}
                      onChange={() => toggleMember(m._id)}
                    />
                    <span>{m.name}</span>
                  </label>
                ) : splitType === "EXACT" ? (
                  <>
                    <span>{m.name}</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="split-input"
                      placeholder="₹ 0.00"
                      value={exactValues[m._id]}
                      onChange={(e) =>
                        setExactValues((prev) => ({ ...prev, [m._id]: e.target.value }))
                      }
                    />
                  </>
                ) : (
                  <>
                    <span>{m.name}</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      className="split-input"
                      placeholder="0 %"
                      value={pctValues[m._id]}
                      onChange={(e) =>
                        setPctValues((prev) => ({ ...prev, [m._id]: e.target.value }))
                      }
                    />
                  </>
                )}
              </div>
            ))}
          </div>

          <div className={splitCheck.valid ? "split-status ok" : "split-status warn"}>
            {splitCheck.message}
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!splitCheck.valid || submitting}
            >
              {submitting ? "Saving..." : "Save Expense"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddExpenseModal;