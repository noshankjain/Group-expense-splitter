# SplitLedger — Group Expense Splitter & Debt Simplifier

SplitLedger is a full-stack MERN application for tracking shared group expenses (trips, roommates, or team outings), validating complex bill splits with zero floating-point drift, and computing the minimum number of settlement transfers needed to clear everyone's balances.

---

## Features & Functionality

- **Authentication & Session Management:** Register, sign in, and maintain authenticated sessions with `bcryptjs` password hashing and JWT bearer tokens.
- **Group Management:** Create expense groups, view all groups you belong to, and add registered users by email with strict group-membership access control.
- **Three Expense Split Modes (with Live UI & Server Validation):**
  - **Equal:** Splits bills evenly across selected members with deterministic remainder distribution so no paisa is ever lost.
  - **Exact:** Assigns custom amounts per member and enforces that individual shares sum exactly to the bill total.
  - **Percentage:** Assigns percentage shares (validated to `100.00%` using integer basis points) and distributes fractional remainders via the Largest Remainder (Hamilton) method.
- **Dynamic Net Balances & Debt Simplification:** Computes every member's live net balance directly from the expense and settlement ledger and simplifies multi-way debts into at most $N - 1$ transfers.
- **Settlement Recording ("Mark as Paid"):** One-click inline settlement confirmation with optional payment notes (e.g., UPI reference) that immediately updates balances and logs to Settlement History.
- **Filterable Expense Ledger:** Filter expenses server-side by category (`Food`, `Travel`, `Stay`, `Utilities`, `Shopping`, `Other`) or payer, inspect per-member split chips, and delete expenses with automatic balance recalculation.

---

## Technologies Used

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite, React Router v7, Axios, Modular CSS |
| **Backend** | Node.js (ESM), Express 5, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv` |
| **Database** | MongoDB, Mongoose 9 |
| **Testing** | Node.js built-in Test Runner (`node:test`) & `node:assert/strict` (Unit + HTTP/MongoDB Integration Tests) |
| **AI Dev Tool** | CodeZero (`frigga.code0`) VS Code Extension |

---

## Application Architecture

SplitLedger is structured as a modular monorepo (`server/` + `client/`) with clear separation between routing, validation, HTTP orchestration, pure business math, and persistence.

```text
Group-expense-splitter/
├── docs/
│   └── screenshots/              # Application UI screenshots
├── server/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── index.js              # Server bootstrap & MongoDB startup
│       ├── app.js                # Express app export (isolated for integration tests)
│       ├── config/db.js          # Mongoose connection + lifecycle event listeners
│       ├── models/               # User, Group, Expense, Settlement schemas
│       ├── middleware/           # JWT auth guard & centralized error handler
│       ├── validators/           # Request payload & ObjectId validators
│       ├── services/
│       │   ├── split.service.js      # Pure integer math for EQUAL/EXACT/PERCENTAGE
│       │   ├── settlement.service.js # Net balance ledger + Greedy debt simplification
│       │   └── group.service.js      # Group membership guard & balance summary orchestration
│       ├── controllers/          # Auth, Group, Expense, Settlement HTTP handlers
│       ├── routes/               # Modular Express routers (mergeParams for nested group routes)
│       └── tests/
│           ├── math.test.js      # 8 pure algorithm & edge-case unit tests
│           └── api.test.js       # End-to-end HTTP + MongoDB integration test
└── client/
    ├── .env.example
    ├── package.json
    └── src/
        ├── api/axiosClient.js    # Axios instance + JWT Authorization interceptor
        ├── context/AuthContext.jsx
        ├── utils/currency.js     # Paise <-> INR formatting & 2-decimal validation
        ├── components/           # Navbar, ProtectedRoute, AddExpenseModal, BalanceSummary, ExpenseList
        └── pages/                # LoginPage, RegisterPage, DashboardPage, GroupDetailPage
```

### Key Engineering & Design Decisions

1. **Integer Currency Math (Zero Floating-Point Bugs):**
   All monetary amounts are converted to **integer paise** (`Math.round(amount * 100)`) at the boundary, validated with `Number.isInteger` in both service logic and Mongoose schemas, and formatted back to `₹` only in the React UI. This eliminates IEEE-754 drift (such as `0.1 + 0.2 !== 0.3`).
2. **Deterministic Split Algorithms (`split.service.js`):**
   - *Equal split:* Participant IDs are sorted before distributing `total % count` remainder paise (`₹100 / 3` always yields `₹33.34, ₹33.33, ₹33.33`).
   - *Percentage split:* Percentages are scaled to integer **basis points** (`100% = 10000 bps`), floored to whole paise, and leftover paise are allocated to participants with the highest fractional remainders (**Largest Remainder Method**).
3. **Greedy Debt Simplification (`settlement.service.js`):**
   Net balances are derived fresh from `expenses` and `settlements` (single source of truth—no stale cached balances) and verified against the **zero-sum invariant** ($\sum \text{netBalance} = 0$). Non-zero balances are split into descending-sorted creditors and debtors and matched greedily with two pointers in $O(N \log N)$ time, settling any $N$-person group in at most $N - 1$ transfers.
4. **Schema Modeling Tradeoffs:**
   - `splits` are embedded inside `Expense` because they are bounded by group size and always read/deleted atomically with their parent expense.
   - `Expense` and `Settlement` live in separate collections indexed on `{ groupId: 1, expenseDate: -1 }` and `{ groupId: 1, settledAt: -1 }` so active groups never approach MongoDB's 16 MB document limit.
   - `User.passwordHash` uses `select: false` so populated member references never expose hashes.
5. **Express `app.js` / `index.js` Separation:**
   Exporting the configured Express app without calling `app.listen()` allows `api.test.js` to boot the server on an ephemeral port against an isolated `split_ledger_test` database.

### REST API Overview

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server health check |
| `POST` | `/api/auth/register` | Public | Register a new user and issue JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and issue JWT |
| `GET` | `/api/auth/me` | Bearer JWT | Fetch current user profile |
| `POST` | `/api/groups` | Bearer JWT | Create a group (creator added automatically) |
| `GET` | `/api/groups` | Bearer JWT | List groups for the logged-in user |
| `GET` | `/api/groups/:groupId` | Member JWT | Get group details and populated members |
| `POST` | `/api/groups/:groupId/members` | Member JWT | Add an existing registered user by email |
| `POST` | `/api/groups/:groupId/expenses` | Member JWT | Create expense with `EQUAL`, `EXACT`, or `PERCENTAGE` splits |
| `GET` | `/api/groups/:groupId/expenses` | Member JWT | List group expenses (supports `?category=&paidBy=`) |
| `DELETE` | `/api/groups/:groupId/expenses/:expenseId` | Member JWT | Delete an expense scoped to the group |
| `GET` | `/api/groups/:groupId/balances` | Member JWT | Compute net balances, total spend, and simplified transfers |
| `POST` | `/api/groups/:groupId/settlements` | Member JWT | Record a settlement payment between two members |
| `GET` | `/api/groups/:groupId/settlements` | Member JWT | List recorded settlements for the group |

---

## Setup & Installation Instructions

### Prerequisites
- **Node.js** v20+ (tested on Node.js v23.7.0)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a **MongoDB Atlas** URI

### 1. Clone the Repository
```bash
git clone [https://github.com/noshankjain/Group-expense-splitter.git](https://github.com/noshankjain/Group-expense-splitter.git)
cd Group-expense-splitter
```

### 2. Configure & Install Backend
```bash
cd server
npm install
```

Create `server/.env` from `server/.env.example`:
```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Update `server/.env` with your MongoDB URI and a strong random `JWT_SECRET`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/split_ledger
JWT_SECRET=your_long_random_secret_here
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

### 3. Configure & Install Frontend
```bash
cd ../client
npm install
```

Create `client/.env` from `client/.env.example`:
```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

---

## Instructions to Run the Application & Tests

### Start Backend (`server/`)
```bash
cd server
npm run dev
```
The API runs at `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

### Start Frontend (`client/`)
Open a second terminal:
```bash
cd client
npm run dev
```
Open `http://localhost:5173` in your browser.

### Build Frontend for Production
```bash
cd client
npm run build
```

### Run Automated Tests (Unit + Integration)
Ensure local MongoDB is running (integration tests use an isolated `split_ledger_test` database and drop it automatically after completion):
```bash
cd server
npm test
```
Expected output: **9 passing tests** (8 pure split/settlement unit tests + 1 end-to-end API integration test covering auth, group isolation, expense splitting, and settlement resolution).

---

## Screenshots

> Add your captured UI screenshots inside `docs/screenshots/` using the filenames below so they render automatically on GitHub.

| Dashboard & Group Creation | Add Expense Modal (Live Split Validation) |
| :---: | :---: |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Add Expense](docs/screenshots/add-expense.png) |

| Balances & Simplified Settlements | Filterable Expense Ledger |
| :---: | :---: |
| ![Balances](docs/screenshots/balances.png) | ![Expenses](docs/screenshots/expenses.png) |

---

## AI Development Experience (Code0 VS Code Extension)

I used the **CodeZero (`frigga.code0`)** VS Code extension in **Planned (`asks first`) mode** across the backend scaffold, database schemas, unit testing, API security review, and React-to-Express integration stages.

Keeping Code0 in plan-approval mode prevented silent file edits and forced every suggestion to be reviewed against the actual runtime stack (Express 5, Mongoose 9, React 19) before entering the repository. Several times, Code0 surfaced useful diagnostics quickly—while independent verification caught outdated framework assumptions, broken test math, and a missed React hook dependency loop.

### 5 Specific Development Tasks Using Code0

#### 1. Backend Scaffold Review & Error-Handling Hardening (Application Understanding & Debugging)
- **How Code0 helped:** Traced startup and request middleware flow across `index.js`, `app.js`, `config/db.js`, and `error.middleware.js`. Identified two genuine gaps: missing Mongoose runtime lifecycle listeners (`error`, `disconnected`) and missing server-side logging for unhandled `5xx` responses.
- **What I independently verified:** Caught two errors in Code0's output:
  1. Code0 claimed Express 5 does not auto-catch rejected `async` route promises and recommended `express-async-errors` (an outdated Express 4 requirement—rejected).
  2. In its edited `error.middleware.js`, Code0 guarded logging with `if (err.statusCode >= 500)` instead of checking the normalized `statusCode`. For standard runtime errors where `err.statusCode` is `undefined`, `undefined >= 500` evaluates to `false`, silently skipping logging.
- **Final outcome:** Manually fixed the guard to `if (statusCode >= 500)`, kept the Mongoose disconnect/error listeners, and verified live DB connection + `/api/health` response locally.

#### 2. Currency-Unit Integrity Audit Across Models & Services (Database Integration)
- **How Code0 helped:** Audited `split.service.js`, `settlement.service.js`, `Expense.js`, and `Settlement.js` together to trace how rupee inputs convert to `amountPaise` and verify integer enforcement across layers.
- **What I independently verified:** Double-checked Code0's conclusion that "no floating-point field can enter MongoDB" against `Expense.js`. Confirmed that all *monetary* fields (`totalAmountPaise`, `splits.amountPaise`, `Settlement.amountPaise`) enforce `Number.isInteger`, while `splits.percentage` is intentionally stored as a decimal display value (e.g., `33.33`) with calculations performed in integer basis points (`10000`).
- **Final outcome:** Confirmed end-to-end integer safety for all monetary ledger calculations before writing controllers.

#### 3. Edge-Case Unit Test Generation (Testing)
- **How Code0 helped:** Proposed 3 additional unit tests for `server/src/tests/math.test.js` covering a `0`-paise participant in an `EXACT` split, duplicate participant rejection, and a 4-person `simplifyDebts` bound test ($\le N - 1$ transfers).
- **What I independently verified:** Hand-verified the math in Code0's proposed 4-person test and caught 3 bugs before adding it:
  1. The fixture `{ A: 4000, B: -3000, C: -500, D: -1000 }` summed to `-500` instead of `0` (invalid ledger state).
  2. Its verification loop inverted the payment signs (`remaining[from] -= amount`, `remaining[to] += amount`).
  3. Checking only `sum === 0` did not assert that every member's individual balance reached `0`.
- **Final outcome:** Corrected the fixture to `{ A: 4500, B: -3000, C: -500, D: -1000 }`, fixed the signs, asserted every user reaches `0`, and verified all 9 tests pass with `npm test`.

#### 4. REST API Authorization & Validation Audit (API Creation & Security Review)
- **How Code0 helped:** Reviewed `auth.middleware.js`, `group.service.js`, `expense.validator.js`, `expense.controller.js`, and `settlement.controller.js`, surfacing tradeoffs around group-wide vs. creator-only deletion, unbounded list queries, and `404` vs. `403` group-lookup responses.
- **What I independently verified:** Evaluated each finding against product requirements. Rejected Code0's recommendation to place a unique index on `(groupId, fromUser, toUser, amountPaise)` in `Settlement` because members can legitimately record repeat settlements of the same amount across different weeks. Confirmed cross-group IDOR isolation (`assertGroupMember` + `{ _id, groupId }` scoped deletion) is enforced and documented pagination & stricter role rules as known limitations.
- **Final outcome:** Retained clean group-trust workflows without breaking repeat settlements while documenting clear production hardening steps.

#### 5. React-to-Express Integration Review & Double-Fetch Refactoring (Component Development & Refactoring)
- **How Code0 helped:** Audited `AddExpenseModal.jsx`, `GroupDetailPage.jsx`, `ExpenseList.jsx`, and `currency.js` to confirm client-side `parseRupeesToPaise` aligns with backend `totalAmountPaise` validation and INR display formatting.
- **What I independently verified:** Tested Code0's claim that changing expense filters caused "no double-fetch" by tracing React's hook dependencies and checking browser DevTools Network traffic. Found that keeping `filters` inside `loadGroupWorkspace`'s `useCallback` dependency array caused `useEffect` to re-run alongside `handleFilterChange`, firing 5 requests instead of 1 (also noted Code0 misattributed backend `mongoose.Types.ObjectId.isValid` logic to `GroupDetailPage.jsx`).
- **Final outcome:** Refactored `GroupDetailPage.jsx` to separate `loadGroupCore` (keyed on `groupId`) from filtered expense fetching (keyed on `filters`), verified only 1 `/expenses` request fires per filter change, and confirmed a clean `npm run build`.

---

## Known Limitations & Future Scope

- **Group-Trust Permission Model:** Any member of a group can log expenses paid by another member, delete expenses, or record settlements (standard collaborative expense-tracker behavior). Production hardening could restrict deletion/settlements to involved participants or group admins.
- **Unbounded List Queries:** Expense and settlement endpoints return all records for a group; adding cursor or page-based pagination would support very large multi-year groups.
- **Single Currency (`INR ₹`):** All calculations assume a single currency per group; multi-currency FX conversion is out of scope.
- **Registered Members Only:** Users must register an account before being added to a group by email; email invite workflows and settlement reversal/edit endpoints are planned for future iterations.