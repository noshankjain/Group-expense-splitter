import { formatPaise } from "../utils/currency";

const CATEGORIES = ["Food", "Travel", "Stay", "Utilities", "Shopping", "Other"];

const ExpenseList = ({ expenses, members, filters, onFilterChange, onDelete }) => {
  const handleDelete = (expense) => {
    const confirmed = window.confirm(
      `Delete "${expense.description}" (${formatPaise(expense.totalAmountPaise)})?`
    );
    if (confirmed) {
      onDelete(expense._id);
    }
  };

  return (
    <section className="card">
      <div className="toolbar">
        <h3>Expenses ({expenses.length})</h3>
        <div className="filter-group">
          <select
            value={filters.category}
            onChange={(e) => onFilterChange({ ...filters, category: e.target.value })}
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={filters.paidBy}
            onChange={(e) => onFilterChange({ ...filters, paidBy: e.target.value })}
          >
            <option value="">All Payers</option>
            {members.map((m) => (
              <option key={m._id} value={m._id}>
                Paid by {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {expenses.length === 0 ? (
        <div className="empty-box">No expenses match the current filter.</div>
      ) : (
        <div className="ledger-list">
          {expenses.map((exp) => (
            <div key={exp._id} className="expense-item">
              <div className="expense-top">
                <div>
                  <div className="expense-title-row">
                    <strong>{exp.description}</strong>
                    <span className="badge">{exp.category}</span>
                    <span className="badge badge-subtle">{exp.splitType}</span>
                  </div>
                  <div className="subtext">
                    Paid by <strong>{exp.paidBy?.name}</strong> on{" "}
                    {new Date(exp.expenseDate).toLocaleDateString("en-IN")}
                  </div>
                </div>

                <div className="row-actions">
                  <strong className="expense-amount">
                    {formatPaise(exp.totalAmountPaise)}
                  </strong>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDelete(exp)}
                  >
                    Delete
                  </button>
                </div>
              </div>

              <div className="member-chips">
                {exp.splits.map((s) => (
                  <span key={s.userId?._id || s.userId} className="chip">
                    {s.userId?.name || "Member"}: {formatPaise(s.amountPaise)}
                    {s.percentage !== null && s.percentage !== undefined
                      ? ` (${s.percentage}%)`
                      : ""}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default ExpenseList;