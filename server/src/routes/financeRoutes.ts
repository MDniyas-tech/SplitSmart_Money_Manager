import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getStoreForUser } from '../repositories/index.js';
import {
  buildAnalyticsReport,
  buildDashboardSummary,
  computeBudgetsWithUsage,
  transactionsToCsv,
} from '../services/financeService.js';
import { AppError } from '../types/domain.js';
import {
  budgetUpdateSchema,
  budgetUpsertSchema,
  transactionCreateSchema,
  transactionUpdateSchema,
} from '../utils/validation.js';

export const financeRouter = Router();

financeRouter.use(requireAuth);

function parseMonthYear(query: Record<string, unknown>): { month: number; year: number } {
  const now = new Date();
  const month = query.month ? Number(query.month) : now.getUTCMonth() + 1;
  const year = query.year ? Number(query.year) : now.getUTCFullYear();
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new AppError('Month must be an integer between 1 and 12.', 400, 'INVALID_MONTH');
  }
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new AppError('Year must be between 2000 and 2100.', 400, 'INVALID_YEAR');
  }
  return { month, year };
}

financeRouter.get('/dashboard', async (req, res, next) => {
  try {
    const user = req.user!;
    const store = getStoreForUser(Boolean(user.isDemo));
    const { month, year } = parseMonthYear(req.query as Record<string, unknown>);
    const [transactions, budgets, groups] = await Promise.all([
      store.listTransactions(user.id),
      store.listBudgets(user.id, month, year),
      store.listGroupsForUser(user.id),
    ]);

    const summary = buildDashboardSummary(transactions, budgets, month, year);

    const groupBalances = groups.map((g) => {
      const me = g.members.find(
        (m) => m.userId === user.id || m.name.toLowerCase() === user.name.toLowerCase()
      );
      const myBalance = me
        ? g.balances.find((b) => b.memberId === me.id)?.netBalance ?? 0
        : 0;
      return {
        id: g.id,
        name: g.name,
        memberCount: g.members.length,
        totalGroupSpend: g.totalGroupSpend,
        outstandingTotal: g.outstandingTotal,
        myNetBalance: myBalance,
      };
    });

    res.json({ ...summary, groupBalances });
  } catch (err) {
    next(err);
  }
});

financeRouter.get('/transactions', async (req, res, next) => {
  try {
    const user = req.user!;
    const store = getStoreForUser(Boolean(user.isDemo));
    let items = await store.listTransactions(user.id);

    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate.trim() : '';
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate.trim() : '';
    const month = req.query.month ? Number(req.query.month) : null;
    const year = req.query.year ? Number(req.query.year) : null;

    if (search) {
      items = items.filter(
        (t) =>
          t.title.toLowerCase().includes(search) ||
          t.description.toLowerCase().includes(search) ||
          t.notes.toLowerCase().includes(search) ||
          t.category.toLowerCase().includes(search)
      );
    }
    if (category && category !== 'All') {
      items = items.filter((t) => t.category === category);
    }
    if (type && (type === 'income' || type === 'expense')) {
      items = items.filter((t) => t.type === type);
    }
    if (startDate) {
      items = items.filter((t) => t.transactionDate >= startDate);
    }
    if (endDate) {
      items = items.filter((t) => t.transactionDate <= endDate);
    }
    if (month && year) {
      const prefix = `${year}-${String(month).padStart(2, '0')}`;
      items = items.filter((t) => t.transactionDate.startsWith(prefix));
    }

    res.json({ transactions: items });
  } catch (err) {
    next(err);
  }
});

financeRouter.post('/transactions', async (req, res, next) => {
  try {
    const user = req.user!;
    const parsed = transactionCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid transaction data.', 400, 'VALIDATION_ERROR');
    }
    const store = getStoreForUser(Boolean(user.isDemo));
    const created = await store.createTransaction(user.id, parsed.data);
    res.status(201).json({ transaction: created });
  } catch (err) {
    next(err);
  }
});

financeRouter.put('/transactions/:id', async (req, res, next) => {
  try {
    const user = req.user!;
    const parsed = transactionUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid transaction update.', 400, 'VALIDATION_ERROR');
    }
    const store = getStoreForUser(Boolean(user.isDemo));
    const updated = await store.updateTransaction(user.id, req.params.id, parsed.data);
    res.json({ transaction: updated });
  } catch (err) {
    next(err);
  }
});

financeRouter.delete('/transactions/:id', async (req, res, next) => {
  try {
    const user = req.user!;
    const store = getStoreForUser(Boolean(user.isDemo));
    await store.deleteTransaction(user.id, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

financeRouter.get('/budgets', async (req, res, next) => {
  try {
    const user = req.user!;
    const { month, year } = parseMonthYear(req.query as Record<string, unknown>);
    const store = getStoreForUser(Boolean(user.isDemo));
    const [budgets, transactions] = await Promise.all([
      store.listBudgets(user.id, month, year),
      store.listTransactions(user.id),
    ]);
    const budgetsWithUsage = computeBudgetsWithUsage(budgets, transactions, month, year);
    res.json({ budgets: budgetsWithUsage, month, year });
  } catch (err) {
    next(err);
  }
});

financeRouter.post('/budgets', async (req, res, next) => {
  try {
    const user = req.user!;
    const parsed = budgetUpsertSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid budget data.', 400, 'VALIDATION_ERROR');
    }
    const store = getStoreForUser(Boolean(user.isDemo));
    const budget = await store.upsertBudget(user.id, parsed.data);
    res.status(201).json({ budget });
  } catch (err) {
    next(err);
  }
});

financeRouter.put('/budgets/:id', async (req, res, next) => {
  try {
    const user = req.user!;
    const parsed = budgetUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid budget amount.', 400, 'VALIDATION_ERROR');
    }
    const store = getStoreForUser(Boolean(user.isDemo));
    const budget = await store.updateBudget(user.id, req.params.id, parsed.data.limitAmount);
    res.json({ budget });
  } catch (err) {
    next(err);
  }
});

financeRouter.delete('/budgets/:id', async (req, res, next) => {
  try {
    const user = req.user!;
    const store = getStoreForUser(Boolean(user.isDemo));
    await store.deleteBudget(user.id, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

financeRouter.get('/analytics', async (req, res, next) => {
  try {
    const user = req.user!;
    const { month, year } = parseMonthYear(req.query as Record<string, unknown>);
    const monthsCount = req.query.months ? Math.min(12, Math.max(3, Number(req.query.months))) : 6;
    const store = getStoreForUser(Boolean(user.isDemo));
    const [transactions, groups] = await Promise.all([
      store.listTransactions(user.id),
      store.listGroupsForUser(user.id),
    ]);
    const report = buildAnalyticsReport(transactions, groups, month, year, monthsCount);
    res.json(report);
  } catch (err) {
    next(err);
  }
});

financeRouter.get('/export/csv', async (req, res, next) => {
  try {
    const user = req.user!;
    const store = getStoreForUser(Boolean(user.isDemo));
    let transactions = await store.listTransactions(user.id);
    if (req.query.month && req.query.year) {
      const { month, year } = parseMonthYear(req.query as Record<string, unknown>);
      const prefix = `${year}-${String(month).padStart(2, '0')}`;
      transactions = transactions.filter((t) => t.transactionDate.startsWith(prefix));
    }
    const csv = transactionsToCsv(transactions);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="split-smart-transactions.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

financeRouter.get('/export/report', async (req, res, next) => {
  try {
    const user = req.user!;
    const { month, year } = parseMonthYear(req.query as Record<string, unknown>);
    const store = getStoreForUser(Boolean(user.isDemo));
    const [transactions, budgets, groups] = await Promise.all([
      store.listTransactions(user.id),
      store.listBudgets(user.id, month, year),
      store.listGroupsForUser(user.id),
    ]);
    const summary = buildDashboardSummary(transactions, budgets, month, year);
    const ym = `${year}-${String(month).padStart(2, '0')}`;
    const lines = [
      `SPLIT SMART - MONTHLY FINANCIAL REPORT (${ym})`,
      `Account: ${user.name} (${user.email})${user.isDemo ? ' [DEMO DATA]' : ''}`,
      `Generated: ${new Date().toISOString()}`,
      `====================================================`,
      `Monthly Income:      ${summary.monthlyIncome.toFixed(2)}`,
      `Monthly Expenses:    ${summary.monthlyExpenses.toFixed(2)}`,
      `Remaining Balance:   ${summary.remainingAmount.toFixed(2)}`,
      `Savings Rate:        ${summary.savingsRatePercent}%`,
      ``,
      `CATEGORY BREAKDOWN`,
      `------------------`,
      ...(summary.categoryBreakdown.length > 0
        ? summary.categoryBreakdown.map(
            (c) => `- ${c.category.padEnd(16)} ${c.amount.toFixed(2).padStart(10)} (${c.percentage}%)`
          )
        : ['- No expenses recorded for this period']),
      ``,
      `BUDGET UTILIZATION`,
      `------------------`,
      ...(summary.budgets.length > 0
        ? summary.budgets.map(
            (b) =>
              `- ${b.category.padEnd(16)} ${b.spentAmount.toFixed(2)} / ${b.limitAmount.toFixed(2)} (${b.utilizationPercent}% - ${b.status.toUpperCase()})`
          )
        : ['- No budgets configured for this period']),
      ``,
      `GROUP BALANCES`,
      `--------------`,
      ...(groups.length > 0
        ? groups.map((g) => `- ${g.name}: Total Spend ${g.totalGroupSpend.toFixed(2)}, Outstanding ${g.outstandingTotal.toFixed(2)}`)
        : ['- No groups']),
    ];

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="split-smart-report-${ym}.txt"`);
    res.send(lines.join('\n'));
  } catch (err) {
    next(err);
  }
});
