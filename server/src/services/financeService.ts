import {
  Budget,
  BudgetWithUsage,
  GroupDetails,
  Transaction,
} from '../types/domain.js';
import { fromPaise, toPaise } from '../utils/money.js';

export interface SmartAlert {
  id: string;
  severity: 'warning' | 'danger' | 'info';
  title: string;
  message: string;
  category?: string;
}

export interface DashboardSummary {
  month: number;
  year: number;
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  remainingAmount: number;
  monthlySavings: number;
  savingsRatePercent: number;
  totalBudgetLimit: number;
  totalBudgetSpent: number;
  remainingMonthlyBudget: number;
  categoryBreakdown: Array<{ category: string; amount: number; percentage: number }>;
  monthlySeries: Array<{
    monthKey: string;
    label: string;
    income: number;
    expenses: number;
    savings: number;
  }>;
  dailyExpenseSeries: Array<{ day: string; amount: number }>;
  budgets: BudgetWithUsage[];
  alerts: SmartAlert[];
  upcomingRecurring: Array<{
    id: string;
    title: string;
    category: string;
    amount: number;
    dueDay: number;
    paymentMethod: string;
  }>;
  recentTransactions: Transaction[];
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function getMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function computeBudgetsWithUsage(
  budgets: Budget[],
  transactions: Transaction[],
  month: number,
  year: number
): BudgetWithUsage[] {
  const ym = getMonthKey(year, month);
  const spentByCategoryPaise = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type === 'expense' && tx.transactionDate.startsWith(ym)) {
      spentByCategoryPaise.set(
        tx.category,
        (spentByCategoryPaise.get(tx.category) ?? 0) + toPaise(tx.amount)
      );
    }
  }

  return budgets
    .filter((b) => b.month === month && b.year === year)
    .map((b) => {
      const limitPaise = toPaise(b.limitAmount);
      const spentPaise = spentByCategoryPaise.get(b.category) ?? 0;
      const remainingPaise = limitPaise - spentPaise;
      const utilizationPercent =
        limitPaise > 0 ? Number(((spentPaise / limitPaise) * 100).toFixed(1)) : 0;

      let status: BudgetWithUsage['status'] = 'healthy';
      if (utilizationPercent >= 100) status = 'exceeded';
      else if (utilizationPercent >= 75) status = 'warning';

      return {
        ...b,
        spentAmount: fromPaise(spentPaise),
        remainingAmount: fromPaise(remainingPaise),
        utilizationPercent,
        status,
      };
    })
    .sort((a, b) => b.utilizationPercent - a.utilizationPercent);
}

export function generateSmartAlerts(
  budgetsWithUsage: BudgetWithUsage[],
  transactions: Transaction[],
  month: number,
  year: number
): SmartAlert[] {
  const alerts: SmartAlert[] = [];

  for (const b of budgetsWithUsage) {
    if (b.status === 'exceeded') {
      alerts.push({
        id: `budget-exceeded-${b.id}`,
        severity: 'danger',
        category: b.category,
        title: `${b.category} budget exceeded`,
        message: `Spent ${b.spentAmount.toFixed(2)} of ${b.limitAmount.toFixed(2)} (${b.utilizationPercent}%).`,
      });
    } else if (b.status === 'warning') {
      alerts.push({
        id: `budget-warn-${b.id}`,
        severity: 'warning',
        category: b.category,
        title: `Approaching ${b.category} limit`,
        message: `${b.utilizationPercent}% used — ${b.remainingAmount.toFixed(2)} remaining this month.`,
      });
    }
  }

  // Unusual category spike detection compared to previous month
  const currYm = getMonthKey(year, month);
  const prevDate = new Date(Date.UTC(year, month - 2, 1));
  const prevYm = getMonthKey(prevDate.getUTCFullYear(), prevDate.getUTCMonth() + 1);

  const currCat = new Map<string, number>();
  const prevCat = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (tx.transactionDate.startsWith(currYm)) {
      currCat.set(tx.category, (currCat.get(tx.category) ?? 0) + toPaise(tx.amount));
    } else if (tx.transactionDate.startsWith(prevYm)) {
      prevCat.set(tx.category, (prevCat.get(tx.category) ?? 0) + toPaise(tx.amount));
    }
  }

  for (const [cat, currPaise] of currCat.entries()) {
    const prevPaise = prevCat.get(cat) ?? 0;
    if (prevPaise > 0 && currPaise > prevPaise * 1.35 && currPaise - prevPaise >= 50000) {
      const pctIncrease = Math.round(((currPaise - prevPaise) / prevPaise) * 100);
      alerts.push({
        id: `spike-${cat}`,
        severity: 'info',
        category: cat,
        title: `${cat} spending up ${pctIncrease}%`,
        message: `You spent ${fromPaise(currPaise).toFixed(2)} on ${cat} vs ${fromPaise(prevPaise).toFixed(2)} last month.`,
      });
    }
  }

  return alerts;
}

export function buildDashboardSummary(
  transactions: Transaction[],
  budgets: Budget[],
  month: number,
  year: number
): DashboardSummary {
  const ym = getMonthKey(year, month);

  let allTimeIncomePaise = 0;
  let allTimeExpensePaise = 0;
  let monthlyIncomePaise = 0;
  let monthlyExpensePaise = 0;

  const categoryPaise = new Map<string, number>();
  const dailyExpensePaise = new Map<string, number>();

  for (const tx of transactions) {
    const p = toPaise(tx.amount);
    if (tx.type === 'income') {
      allTimeIncomePaise += p;
      if (tx.transactionDate.startsWith(ym)) monthlyIncomePaise += p;
    } else {
      allTimeExpensePaise += p;
      if (tx.transactionDate.startsWith(ym)) {
        monthlyExpensePaise += p;
        categoryPaise.set(tx.category, (categoryPaise.get(tx.category) ?? 0) + p);
        const day = tx.transactionDate.slice(8, 10);
        dailyExpensePaise.set(day, (dailyExpensePaise.get(day) ?? 0) + p);
      }
    }
  }

  const budgetsWithUsage = computeBudgetsWithUsage(budgets, transactions, month, year);
  const totalBudgetLimitPaise = budgetsWithUsage.reduce((s, b) => s + toPaise(b.limitAmount), 0);
  const totalBudgetSpentPaise = budgetsWithUsage.reduce((s, b) => s + toPaise(b.spentAmount), 0);
  const remainingMonthlyBudgetPaise = totalBudgetLimitPaise - totalBudgetSpentPaise;

  const remainingAmountPaise = monthlyIncomePaise - monthlyExpensePaise;
  const monthlySavingsPaise = Math.max(0, remainingAmountPaise);
  const savingsRatePercent =
    monthlyIncomePaise > 0
      ? Number(((remainingAmountPaise / monthlyIncomePaise) * 100).toFixed(1))
      : 0;

  const categoryBreakdown = Array.from(categoryPaise.entries())
    .map(([category, paise]) => ({
      category,
      amount: fromPaise(paise),
      percentage:
        monthlyExpensePaise > 0 ? Number(((paise / monthlyExpensePaise) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Build 6-month trend ending at selected (year, month)
  const monthlySeries: DashboardSummary['monthlySeries'] = [];
  for (let offset = -5; offset <= 0; offset++) {
    const d = new Date(Date.UTC(year, month - 1 + offset, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const key = getMonthKey(y, m);
    let inc = 0;
    let exp = 0;
    for (const tx of transactions) {
      if (!tx.transactionDate.startsWith(key)) continue;
      if (tx.type === 'income') inc += toPaise(tx.amount);
      else exp += toPaise(tx.amount);
    }
    monthlySeries.push({
      monthKey: key,
      label: `${MONTH_NAMES[m - 1]} ${String(y).slice(2)}`,
      income: fromPaise(inc),
      expenses: fromPaise(exp),
      savings: fromPaise(Math.max(0, inc - exp)),
    });
  }

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dailyExpenseSeries: DashboardSummary['dailyExpenseSeries'] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dayKey = String(d).padStart(2, '0');
    dailyExpenseSeries.push({
      day: dayKey,
      amount: fromPaise(dailyExpensePaise.get(dayKey) ?? 0),
    });
  }

  const recurringMap = new Map<
    string,
    { id: string; title: string; category: string; amount: number; dueDay: number; paymentMethod: string }
  >();
  for (const tx of transactions) {
    if (tx.isRecurring && tx.type === 'expense') {
      const key = `${tx.title.toLowerCase()}-${tx.category}`;
      if (!recurringMap.has(key)) {
        recurringMap.set(key, {
          id: tx.id,
          title: tx.title,
          category: tx.category,
          amount: tx.amount,
          dueDay: Number(tx.transactionDate.slice(8, 10)),
          paymentMethod: tx.paymentMethod,
        });
      }
    }
  }

  const alerts = generateSmartAlerts(budgetsWithUsage, transactions, month, year);
  const recentTransactions = transactions
    .filter((tx) => tx.transactionDate.startsWith(ym))
    .slice(0, 8);

  return {
    month,
    year,
    totalBalance: fromPaise(allTimeIncomePaise - allTimeExpensePaise),
    monthlyIncome: fromPaise(monthlyIncomePaise),
    monthlyExpenses: fromPaise(monthlyExpensePaise),
    remainingAmount: fromPaise(remainingAmountPaise),
    monthlySavings: fromPaise(monthlySavingsPaise),
    savingsRatePercent,
    totalBudgetLimit: fromPaise(totalBudgetLimitPaise),
    totalBudgetSpent: fromPaise(totalBudgetSpentPaise),
    remainingMonthlyBudget: fromPaise(remainingMonthlyBudgetPaise),
    categoryBreakdown,
    monthlySeries,
    dailyExpenseSeries,
    budgets: budgetsWithUsage,
    alerts,
    upcomingRecurring: Array.from(recurringMap.values()).sort((a, b) => a.dueDay - b.dueDay),
    recentTransactions,
  };
}

export interface AnalyticsReport {
  monthsCount: number;
  monthlyIncomeVsExpenses: Array<{
    monthKey: string;
    label: string;
    income: number;
    expenses: number;
    savings: number;
  }>;
  weeklySpendingTrends: Array<{ weekLabel: string; amount: number }>;
  categoryBreakdown: Array<{ category: string; amount: number; percentage: number }>;
  monthComparison: Array<{
    category: string;
    currentMonth: number;
    previousMonth: number;
    changePercent: number;
  }>;
  groupOverview: Array<{
    groupId: string;
    groupName: string;
    totalSpend: number;
    outstandingTotal: number;
    memberCount: number;
  }>;
}

export function buildAnalyticsReport(
  transactions: Transaction[],
  groups: GroupDetails[],
  month: number,
  year: number,
  monthsCount = 6
): AnalyticsReport {
  const monthlyIncomeVsExpenses: AnalyticsReport['monthlyIncomeVsExpenses'] = [];
  for (let offset = -(monthsCount - 1); offset <= 0; offset++) {
    const d = new Date(Date.UTC(year, month - 1 + offset, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const key = getMonthKey(y, m);
    let inc = 0;
    let exp = 0;
    for (const tx of transactions) {
      if (!tx.transactionDate.startsWith(key)) continue;
      if (tx.type === 'income') inc += toPaise(tx.amount);
      else exp += toPaise(tx.amount);
    }
    monthlyIncomeVsExpenses.push({
      monthKey: key,
      label: `${MONTH_NAMES[m - 1]} ${String(y).slice(2)}`,
      income: fromPaise(inc),
      expenses: fromPaise(exp),
      savings: fromPaise(Math.max(0, inc - exp)),
    });
  }

  const currYm = getMonthKey(year, month);
  const prevDate = new Date(Date.UTC(year, month - 2, 1));
  const prevYm = getMonthKey(prevDate.getUTCFullYear(), prevDate.getUTCMonth() + 1);

  // Weekly spending buckets in selected month
  const weekBuckets = [0, 0, 0, 0, 0];
  const currCatPaise = new Map<string, number>();
  const prevCatPaise = new Map<string, number>();
  let totalCurrExpensePaise = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const p = toPaise(tx.amount);
    if (tx.transactionDate.startsWith(currYm)) {
      totalCurrExpensePaise += p;
      currCatPaise.set(tx.category, (currCatPaise.get(tx.category) ?? 0) + p);
      const day = Number(tx.transactionDate.slice(8, 10));
      const weekIdx = Math.min(4, Math.floor((day - 1) / 7));
      weekBuckets[weekIdx] += p;
    } else if (tx.transactionDate.startsWith(prevYm)) {
      prevCatPaise.set(tx.category, (prevCatPaise.get(tx.category) ?? 0) + p);
    }
  }

  const weeklySpendingTrends = [
    { weekLabel: 'Days 1–7', amount: fromPaise(weekBuckets[0]) },
    { weekLabel: 'Days 8–14', amount: fromPaise(weekBuckets[1]) },
    { weekLabel: 'Days 15–21', amount: fromPaise(weekBuckets[2]) },
    { weekLabel: 'Days 22–28', amount: fromPaise(weekBuckets[3]) },
    { weekLabel: 'Days 29–31', amount: fromPaise(weekBuckets[4]) },
  ];

  const categoryBreakdown = Array.from(currCatPaise.entries())
    .map(([category, paise]) => ({
      category,
      amount: fromPaise(paise),
      percentage:
        totalCurrExpensePaise > 0
          ? Number(((paise / totalCurrExpensePaise) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const allCats = new Set([...currCatPaise.keys(), ...prevCatPaise.keys()]);
  const monthComparison = Array.from(allCats)
    .map((category) => {
      const curr = currCatPaise.get(category) ?? 0;
      const prev = prevCatPaise.get(category) ?? 0;
      const changePercent =
        prev > 0 ? Number((((curr - prev) / prev) * 100).toFixed(1)) : curr > 0 ? 100 : 0;
      return {
        category,
        currentMonth: fromPaise(curr),
        previousMonth: fromPaise(prev),
        changePercent,
      };
    })
    .sort((a, b) => b.currentMonth - a.currentMonth);

  const groupOverview = groups.map((g) => ({
    groupId: g.id,
    groupName: g.name,
    totalSpend: g.totalGroupSpend,
    outstandingTotal: g.outstandingTotal,
    memberCount: g.members.length,
  }));

  return {
    monthsCount,
    monthlyIncomeVsExpenses,
    weeklySpendingTrends,
    categoryBreakdown,
    monthComparison,
    groupOverview,
  };
}

function escapeCsvCell(value: string | number | boolean): string {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function transactionsToCsv(transactions: Transaction[]): string {
  const headers = [
    'Date',
    'Title',
    'Type',
    'Category',
    'Amount',
    'Payment Method',
    'Description',
    'Notes',
    'Recurring',
  ];
  const rows = transactions.map((t) =>
    [
      t.transactionDate,
      t.title,
      t.type,
      t.category,
      t.amount.toFixed(2),
      t.paymentMethod,
      t.description,
      t.notes,
      t.isRecurring ? 'Yes' : 'No',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\r\n');
}
