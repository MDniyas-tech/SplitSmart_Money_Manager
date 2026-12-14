# Split Smart

**Track smarter. Spend better. Split fairly.**

Split Smart is a full-stack personal money manager, daily expense tracker, monthly budget planner, group expense splitter, and AI financial insights assistant built with React, Vite, TypeScript, Tailwind CSS, Express.js, Supabase PostgreSQL, and Gemini API.

---

## Features

1. **Overview Dashboard**: Dynamic monthly KPIs (Total Balance, Total Income, Total Expenses, Remaining Monthly Budget), 6-month cashflow comparison, daily spending area chart, category breakdown, recurring payments, budget progress, and group balance summaries.
2. **Transaction Management**: Add, edit, delete, search, and filter income/expense transactions by category, date range, and type with strict client and server validation.
3. **Personal Budget Management**: Category-wise monthly limits with live dynamic utilization, approaching-limit warnings (≥ 75%), exceeded notifications (≥ 100%), and smart alerts.
4. **Group Expense Splitting & Settlements**:
   - Create groups (e.g., *College Friends*, *Roommates*, *Trip to Chennai*), add/remove members.
   - Split equally, by custom amounts, or by percentages using exact integer **paise** arithmetic (zero rounding drift).
   - Simplified minimum-transfer settlement algorithm preserving exact net balances.
   - Record full or partial settlements and inspect full group ledger history.
5. **Analytics & Reports**: Interactive Recharts dashboards (monthly cashflow, savings trend, weekly spending, category comparison vs. previous month, group spending overview) plus CSV transaction export and monthly text report download.
6. **Smart Assistant (AI Money Assistant)**:
   - Grounded strictly in the authenticated user's actual backend financial snapshot (never invents transactions/balances; never gives investment or loan recommendations).
   - Uses Google Gemini API when `GEMINI_API_KEY` is configured on the server; otherwise runs a clearly labelled **Deterministic Assistant** using verified local calculations.

---

## Tech Stack

- **Frontend**: React 18, Vite, TypeScript, Tailwind CSS, Framer Motion, Lucide React, Recharts
- **Backend**: Node.js, Express.js, TypeScript, Zod validation, Helmet, CORS
- **Database & Auth**: PostgreSQL + Row Level Security (Supabase) with automatic Local Persistent Store + Demo Mode fallback when Supabase credentials are not yet configured
- **AI**: Google Gemini API (server-side only)

---

## Project Structure

```text
split-smart/
├── client/                  # React + Vite + Tailwind frontend
├── server/                  # Express.js REST API + calculation & AI engines
│   ├── src/
│   └── tests/               # Unit & end-to-end API integration tests
├── supabase/
│   └── migrations/
│       └── 001_schema_and_rls.sql
├── .env.example
└── package.json
```

---

## Getting Started

### 1. Install Dependencies

From the project root (`split-smart/`):

```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` in the root directory:

```bash
cp .env.example .env
```

Key variables:
- `PORT` (default `4000`)
- `CLIENT_URL` (default `http://localhost:5173`)
- `AUTH_SECRET` — long random string used to sign local/demo session tokens
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — *(Optional)* enable Supabase Auth & PostgreSQL
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — *(Optional)* frontend Supabase client auth (Email/Password & Google OAuth)
- `GEMINI_API_KEY` — *(Optional)* server-side Google Gemini API key (never exposed to frontend)
- `GEMINI_MODEL` (default `gemini-3.5-flash-lite`)

### 3. Supabase Database & Auth Setup (Optional)

If you want to connect Supabase PostgreSQL and Supabase Auth:
1. Create a Supabase project.
2. Open the **SQL Editor** in Supabase and run `supabase/migrations/001_schema_and_rls.sql` to create all tables (`users`, `transactions`, `budgets`, `groups`, `group_members`, `group_expenses`, `expense_splits`, `settlements`), indexes, triggers, and Row Level Security policies.
3. In **Authentication → Providers**, enable Email/Password (and optionally Google OAuth).
4. Add your Supabase keys to `.env`.

> **No credentials yet?** Split Smart runs immediately out-of-the-box in **Local Persistent Mode** (`server/data/store.json`) and **Demo Mode** with realistic sample data clearly labeled as demo data.

### 4. Run Locally

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api/health`

### 5. Run Tests & Production Build

```bash
npm test
npm run build
```
