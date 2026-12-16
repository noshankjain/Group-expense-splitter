import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import app from "../app.js";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test_secret_key_for_integration";
const TEST_MONGO_URI = "mongodb://127.0.0.1:27017/split_ledger_test";

let server;
let baseUrl;

const api = async (path, { method = "GET", token, body } = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json();
  return { status: res.status, json };
};

describe("SplitLedger API Integration", () => {
  before(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.db.dropDatabase();
    server = app.listen(0);
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api`;
  });

  after(async () => {
    if (server) server.close();
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });

  it("enforces auth, group isolation, split calculation, and settlement resolution", async () => {
    const unauth = await api("/groups");
    assert.equal(unauth.status, 401);

    const alice = await api("/auth/register", {
      method: "POST",
      body: { name: "Alice", email: "alice@test.com", password: "password123" },
    });
    assert.equal(alice.status, 201);

    const bob = await api("/auth/register", {
      method: "POST",
      body: { name: "Bob", email: "bob@test.com", password: "password123" },
    });
    assert.equal(bob.status, 201);

    const outsider = await api("/auth/register", {
      method: "POST",
      body: { name: "Eve", email: "eve@test.com", password: "password123" },
    });
    assert.equal(outsider.status, 201);

    const groupRes = await api("/groups", {
      method: "POST",
      token: alice.json.data.token,
      body: { name: "Goa Trip", description: "Weekend expenses" },
    });
    assert.equal(groupRes.status, 201);
    const groupId = groupRes.json.data.group._id;

    const addBob = await api(`/groups/${groupId}/members`, {
      method: "POST",
      token: alice.json.data.token,
      body: { email: "bob@test.com" },
    });
    assert.equal(addBob.status, 200);
    assert.equal(addBob.json.data.group.members.length, 2);

    const forbidden = await api(`/groups/${groupId}/balances`, {
      token: outsider.json.data.token,
    });
    assert.equal(forbidden.status, 403);

    const expenseRes = await api(`/groups/${groupId}/expenses`, {
      method: "POST",
      token: alice.json.data.token,
      body: {
        description: "Dinner",
        category: "Food",
        amount: 1000,
        paidBy: alice.json.data.user.id,
        splitType: "EQUAL",
        splits: [alice.json.data.user.id, bob.json.data.user.id],
      },
    });
    assert.equal(expenseRes.status, 201);
    assert.equal(expenseRes.json.data.expense.totalAmountPaise, 100000);

    const balBefore = await api(`/groups/${groupId}/balances`, {
      token: bob.json.data.token,
    });
    assert.equal(balBefore.status, 200);
    assert.equal(balBefore.json.data.simplifiedDebts.length, 1);
    assert.equal(balBefore.json.data.simplifiedDebts[0].amountPaise, 50000);

    const settleRes = await api(`/groups/${groupId}/settlements`, {
      method: "POST",
      token: bob.json.data.token,
      body: {
        fromUser: bob.json.data.user.id,
        toUser: alice.json.data.user.id,
        amountPaise: 50000,
        note: "UPI transfer",
      },
    });
    assert.equal(settleRes.status, 201);

    const balAfter = await api(`/groups/${groupId}/balances`, {
      token: alice.json.data.token,
    });
    assert.equal(balAfter.json.data.simplifiedDebts.length, 0);
  });
});