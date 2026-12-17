import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient, { getApiError } from "../api/axiosClient";

const DashboardPage = () => {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const loadGroups = async () => {
    try {
      setError("");
      const res = await axiosClient.get("/groups");
      setGroups(res.data.data.groups);
    } catch (err) {
      setError(getApiError(err, "Failed to load groups"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGroups();
  }, []);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    setError("");
    setCreating(true);
    try {
      const res = await axiosClient.post("/groups", { name, description });
      setGroups((prev) => [res.data.data.group, ...prev]);
      setName("");
      setDescription("");
    } catch (err) {
      setError(getApiError(err, "Could not create group"));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="container">
      <div className="grid-dashboard">
        <section className="card">
          <h2>Create a Group</h2>
          <p className="muted">Group shared expenses for trips, roommates, or team outings.</p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleCreateGroup} className="stack">
            <label className="field">
              <span>Group Name</span>
              <input
                type="text"
                required
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Goa Trip 2026"
              />
            </label>

            <label className="field">
              <span>Description (optional)</span>
              <input
                type="text"
                maxLength={200}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Hotel, food, and cabs"
              />
            </label>

            <button type="submit" className="btn btn-primary" disabled={creating}>
              {creating ? "Creating..." : "Create Group"}
            </button>
          </form>
        </section>

        <section>
          <div className="section-header">
            <h2>Your Groups</h2>
            <span className="badge">{groups.length}</span>
          </div>

          {loading ? (
            <div className="card muted">Loading groups...</div>
          ) : groups.length === 0 ? (
            <div className="card muted">
              You are not part of any groups yet. Create your first group to start splitting bills.
            </div>
          ) : (
            <div className="group-list">
              {groups.map((group) => (
                <Link key={group._id} to={`/groups/${group._id}`} className="card group-card">
                  <div className="group-card-top">
                    <h3>{group.name}</h3>
                    <span className="badge">{group.members.length} members</span>
                  </div>
                  {group.description && <p className="muted">{group.description}</p>}
                  <div className="member-chips">
                    {group.members.map((m) => (
                      <span key={m._id} className="chip">
                        {m.name}
                      </span>
                    ))}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default DashboardPage;