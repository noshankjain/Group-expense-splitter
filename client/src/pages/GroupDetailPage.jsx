import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axiosClient, { getApiError } from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";
import { formatPaise } from "../utils/currency";
import AddExpenseModal from "../components/AddExpenseModal";
import BalanceSummary from "../components/BalanceSummary";
import ExpenseList from "../components/ExpenseList";

const GroupDetailPage = () => {
  const { groupId } = useParams();
  const { user } = useAuth();

  const [group, setGroup] = useState(null);
  const [summary, setSummary] = useState({
    totalSpendPaise: 0,
    balances: [],
    simplifiedDebts: [],
  });
  const [expenses, setExpenses] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [filters, setFilters] = useState({ category: "", paidBy: "" });
  const [activeTab, setActiveTab] = useState("balances");
  const [showExpenseModal, setShowExpenseModal] = useState(false);

  const [memberEmail, setMemberEmail] = useState("");
  const [addingMember, setAddingMember] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadGroupCore = useCallback(async () => {
    const [groupRes, balRes, settleRes] = await Promise.all([
      axiosClient.get(`/groups/${groupId}`),
      axiosClient.get(`/groups/${groupId}/balances`),
      axiosClient.get(`/groups/${groupId}/settlements`),
    ]);
    setGroup(groupRes.data.data.group);
    setSummary(balRes.data.data);
    setSettlements(settleRes.data.data.settlements);
  }, [groupId]);

  const fetchExpenses = useCallback(
    async (activeFilters) => {
      const params = new URLSearchParams();
      if (activeFilters.category) params.set("category", activeFilters.category);
      if (activeFilters.paidBy) params.set("paidBy", activeFilters.paidBy);
      const query = params.toString() ? `?${params.toString()}` : "";
      const res = await axiosClient.get(`/groups/${groupId}/expenses${query}`);
      setExpenses(res.data.data.expenses);
    },
    [groupId]
  );

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      try {
        setError("");
        await loadGroupCore();
      } catch (err) {
        if (!cancelled) {
          setError(getApiError(err, "Could not load group workspace"));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    init();
    return () => {
      cancelled = true;
    };
  }, [loadGroupCore]);

  useEffect(() => {
    fetchExpenses(filters).catch((err) =>
      setError(getApiError(err, "Failed to load expenses"))
    );
  }, [fetchExpenses, filters]);

  const refreshWorkspace = async () => {
    try {
      setError("");
      await Promise.all([loadGroupCore(), fetchExpenses(filters)]);
    } catch (err) {
      setError(getApiError(err, "Failed to refresh workspace"));
    }
  };

  const handleFilterChange = (nextFilters) => {
    setError("");
    setFilters(nextFilters);
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setAddingMember(true);
    try {
      const res = await axiosClient.post(`/groups/${groupId}/members`, {
        email: memberEmail,
      });
      setGroup(res.data.data.group);
      setMemberEmail("");
      setNotice("Member added to group.");
      const balRes = await axiosClient.get(`/groups/${groupId}/balances`);
      setSummary(balRes.data.data);
    } catch (err) {
      setError(getApiError(err, "Failed to add member"));
    } finally {
      setAddingMember(false);
    }
  };

  const handleDeleteExpense = async (expenseId) => {
    setError("");
    setNotice("");
    try {
      await axiosClient.delete(`/groups/${groupId}/expenses/${expenseId}`);
      setNotice("Expense deleted and balances updated.");
      await refreshWorkspace();
    } catch (err) {
      setError(getApiError(err, "Failed to delete expense"));
    }
  };

  const handleRecordSettlement = async (payload) => {
    setError("");
    setNotice("");
    try {
      await axiosClient.post(`/groups/${groupId}/settlements`, payload);
      setNotice("Settlement recorded.");
      await refreshWorkspace();
    } catch (err) {
      setError(getApiError(err, "Failed to record settlement"));
    }
  };

  if (loading) {
    return <div className="page-center">Loading group workspace...</div>;
  }

  if (!group) {
    return (
      <div className="container">
        <div className="alert alert-error">{error || "Group not found"}</div>
        <Link to="/" className="btn btn-secondary">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const myBalancePaise =
    summary.balances.find((b) => b.user.id === user.id)?.netBalancePaise || 0;

  return (
    <div className="container stack-lg">
      <div className="group-header">
        <div>
          <Link to="/" className="back-link">
            ← All Groups
          </Link>
          <h1>{group.name}</h1>
          {group.description && <p className="muted">{group.description}</p>}
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setShowExpenseModal(true)}
        >
          + Add Expense
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="stats-grid">
        <div className="card stat-card">
          <span className="subtext">Total Group Spend</span>
          <strong>{formatPaise(summary.totalSpendPaise)}</strong>
        </div>

        <div className="card stat-card">
          <span className="subtext">Your Net Balance</span>
          <strong
            className={
              myBalancePaise > 0
                ? "amount-positive"
                : myBalancePaise < 0
                  ? "amount-negative"
                  : ""
            }
          >
            {myBalancePaise > 0
              ? `+${formatPaise(myBalancePaise)}`
              : formatPaise(myBalancePaise)}
          </strong>
        </div>

        <div className="card stat-card">
          <span className="subtext">Pending Settlements</span>
          <strong>{summary.simplifiedDebts.length} transfer(s)</strong>
        </div>
      </div>

      <section className="card member-bar">
        <div>
          <strong>Members ({group.members.length})</strong>
          <div className="member-chips">
            {group.members.map((m) => (
              <span key={m._id} className="chip">
                {m.name} ({m.email})
              </span>
            ))}
          </div>
        </div>

        <form onSubmit={handleAddMember} className="inline-form">
          <input
            type="email"
            required
            placeholder="Add registered user by email"
            value={memberEmail}
            onChange={(e) => setMemberEmail(e.target.value)}
          />
          <button type="submit" className="btn btn-secondary" disabled={addingMember}>
            {addingMember ? "Adding..." : "Add Member"}
          </button>
        </form>
      </section>

      <div className="tabs">
        <button
          type="button"
          className={activeTab === "balances" ? "tab active" : "tab"}
          onClick={() => setActiveTab("balances")}
        >
          Balances & Settle Up
        </button>
        <button
          type="button"
          className={activeTab === "expenses" ? "tab active" : "tab"}
          onClick={() => setActiveTab("expenses")}
        >
          Expenses ({expenses.length})
        </button>
      </div>

      {activeTab === "balances" ? (
        <BalanceSummary
          balances={summary.balances}
          simplifiedDebts={summary.simplifiedDebts}
          settlements={settlements}
          onSettle={handleRecordSettlement}
        />
      ) : (
        <ExpenseList
          expenses={expenses}
          members={group.members}
          filters={filters}
          onFilterChange={handleFilterChange}
          onDelete={handleDeleteExpense}
        />
      )}

      {showExpenseModal && (
        <AddExpenseModal
          groupId={groupId}
          members={group.members}
          currentUserId={user.id}
          onClose={() => setShowExpenseModal(false)}
          onCreated={() => {
            setNotice("Expense added and balances recalculated.");
            refreshWorkspace();
          }}
        />
      )}
    </div>
  );
};

export default GroupDetailPage;