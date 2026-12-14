import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';

async function startTestServer() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Invalid address');
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

async function api(baseUrl: string, path: string, options: RequestInit = {}, token?: string) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, { ...options, headers });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json, text };
}

test('Split Smart API end-to-end auth, ownership isolation, CRUD, splits, and AI', async () => {
  const srv = await startTestServer();
  try {
    // 1. Health check
    const health = await api(srv.baseUrl, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.json.status, 'ok');

    // 2. Protected routes reject unauthenticated access
    const unauth = await api(srv.baseUrl, '/api/transactions');
    assert.equal(unauth.status, 401);

    // 3. Register User A & User B
    const emailA = `usera_${Date.now()}@test.local`;
    const emailB = `userb_${Date.now()}@test.local`;
    const regA = await api(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Alice', email: emailA, password: 'password123' }),
    });
    assert.equal(regA.status, 201);
    const tokenA = regA.json.token as string;

    const regB = await api(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Bob', email: emailB, password: 'password123' }),
    });
    assert.equal(regB.status, 201);
    const tokenB = regB.json.token as string;

    // 4. Create transaction for User A & verify invalid amount/date validation
    const badTx = await api(
      srv.baseUrl,
      '/api/transactions',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Bad Expense',
          amount: -50,
          category: 'Food',
          type: 'expense',
          transactionDate: '2026-02-31',
        }),
      },
      tokenA
    );
    assert.equal(badTx.status, 400);

    const createTx = await api(
      srv.baseUrl,
      '/api/transactions',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Salary',
          amount: 40000,
          category: 'Salary',
          type: 'income',
          paymentMethod: 'Bank Transfer',
          transactionDate: '2026-12-01',
        }),
      },
      tokenA
    );
    assert.equal(createTx.status, 201);
    const txId = (createTx.json.transaction as { id: string }).id;

    const createExp = await api(
      srv.baseUrl,
      '/api/transactions',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Groceries',
          amount: 2500,
          category: 'Food',
          type: 'expense',
          paymentMethod: 'UPI',
          transactionDate: '2026-12-05',
        }),
      },
      tokenA
    );
    assert.equal(createExp.status, 201);

    // 5. Ownership isolation: User B cannot delete User A's transaction
    const hijackDelete = await api(
      srv.baseUrl,
      `/api/transactions/${txId}`,
      { method: 'DELETE' },
      tokenB
    );
    assert.equal(hijackDelete.status, 404);

    // 6. Budget upsert & dynamic utilization
    const createBudget = await api(
      srv.baseUrl,
      '/api/budgets',
      {
        method: 'POST',
        body: JSON.stringify({ category: 'Food', limitAmount: 3000, month: 12, year: 2026 }),
      },
      tokenA
    );
    assert.equal(createBudget.status, 201);

    const dashA = await api(srv.baseUrl, '/api/dashboard?month=12&year=2026', {}, tokenA);
    assert.equal(dashA.status, 200);
    assert.equal(dashA.json.monthlyIncome, 40000);
    assert.equal(dashA.json.monthlyExpenses, 2500);
    assert.equal(dashA.json.remainingAmount, 37500);
    const foodBudget = (dashA.json.budgets as Array<{ category: string; spentAmount: number; status: string }>)[0];
    assert.equal(foodBudget.spentAmount, 2500);
    assert.equal(foodBudget.status, 'warning'); // 2500 / 3000 = 83.3%

    // 7. Group creation, split expense, and permission check
    const groupRes = await api(
      srv.baseUrl,
      '/api/groups',
      {
        method: 'POST',
        body: JSON.stringify({
          name: 'Trip to Chennai',
          members: [{ name: 'Arun' }, { name: 'Rahul' }],
        }),
      },
      tokenA
    );
    assert.equal(groupRes.status, 201);
    const group = groupRes.json.group as { id: string; members: Array<{ id: string; name: string }> };
    assert.equal(group.members.length, 3);

    const hijackGroup = await api(srv.baseUrl, `/api/groups/${group.id}`, {}, tokenB);
    assert.equal(hijackGroup.status, 403);

    const addGroupExp = await api(
      srv.baseUrl,
      `/api/groups/${group.id}/expenses`,
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Hotel Stay',
          totalAmount: 1000,
          paidByMemberId: group.members[0].id,
          splitType: 'equal',
          expenseDate: '2026-12-10',
          participantMemberIds: group.members.map((m) => m.id),
        }),
      },
      tokenA
    );
    assert.equal(addGroupExp.status, 201);
    const updatedGroup = addGroupExp.json.group as {
      simplifiedTransfers: Array<{ amount: number }>;
    };
    const transferSum = updatedGroup.simplifiedTransfers.reduce((s, t) => s + t.amount, 0);
    assert.equal(Number(transferSum.toFixed(2)), 666.66);

    // 8. AI Assistant grounded query + investment guardrail
    const aiFood = await api(
      srv.baseUrl,
      '/api/ai/chat',
      {
        method: 'POST',
        body: JSON.stringify({ question: 'How much did I spend on food?', month: 12, year: 2026 }),
      },
      tokenA
    );
    assert.equal(aiFood.status, 200);
    assert.match(String(aiFood.json.answer), /2500\.00/);

    const aiInvest = await api(
      srv.baseUrl,
      '/api/ai/chat',
      {
        method: 'POST',
        body: JSON.stringify({ question: 'Which stocks should I invest in?', month: 12, year: 2026 }),
      },
      tokenA
    );
    assert.equal(aiInvest.status, 200);
    assert.match(String(aiInvest.json.answer), /cannot provide investment/i);

    // 9. Demo session works and has realistic demo data
    const demo = await api(srv.baseUrl, '/api/auth/demo', { method: 'POST' });
    assert.equal(demo.status, 200);
    assert.equal((demo.json.user as { isDemo: boolean }).isDemo, true);
  } finally {
    await srv.close();
  }
});
