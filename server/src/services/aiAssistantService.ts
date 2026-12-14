import { env, isAiConfigured } from '../config/env.js';
import {
  Budget,
  GroupDetails,
  Transaction,
  TRANSACTION_CATEGORIES,
  User,
} from '../types/domain.js';
import { fromPaise, toPaise } from '../utils/money.js';
import { buildDashboardSummary, getMonthKey } from './financeService.js';

export interface AiInsightsResponse {
  mode: 'gemini' | 'deterministic';
  modelLabel: string;
  summary: string;
  highlights: string[];
  budgetRecommendations: Array<{
    category: string;
    recommendedLimit: number;
    currentAverage: number;
    reason: string;
  }>;
  alerts: Array<{
    severity: 'warning' | 'danger' | 'info';
    title: string;
    message: string;
  }>;
}

export interface AiChatResponse {
  mode: 'gemini' | 'deterministic';
  modelLabel: string;
  answer: string;
  referencedPeriod: string;
  disclaimer?: string;
}

interface FinancialContextSnapshot {
  userName: string;
  selectedPeriod: string;
  previousPeriod: string;
  monthlyIncome: number;
  monthlyExpenses: number;
  remainingAmount: number;
  previousMonthExpenses: number;
  previousMonthIncome: number;
  expenseChangeAmount: number;
  expenseChangePercent: number;
  highestCategory: { category: string; amount: number; percentage: number } | null;
  categoryTotals: Array<{ category: string; amount: number; percentage: number }>;
  categoryChangesVsLastMonth: Array<{
    category: string;
    current: number;
    previous: number;
    delta: number;
  }>;
  budgets: Array<{
    category: string;
    limit: number;
    spent: number;
    remaining: number;
    utilizationPercent: number;
    status: string;
  }>;
  groups: Array<{
    name: string;
    totalSpend: number;
    outstandingTotal: number;
    userNetBalance: number;
  }>;
  recentExpenses: Array<{ title: string; category: string; amount: number; date: string }>;
}

function buildSnapshot(
  user: User,
  transactions: Transaction[],
  budgets: Budget[],
  groups: GroupDetails[],
  month: number,
  year: number
): FinancialContextSnapshot {
  const summary = buildDashboardSummary(transactions, budgets, month, year);
  const currYm = getMonthKey(year, month);
  const prevDate = new Date(Date.UTC(year, month - 2, 1));
  const prevYm = getMonthKey(prevDate.getUTCFullYear(), prevDate.getUTCMonth() + 1);

  let prevExpPaise = 0;
  let prevIncPaise = 0;
  const currCatPaise = new Map<string, number>();
  const prevCatPaise = new Map<string, number>();

  for (const tx of transactions) {
    const p = toPaise(tx.amount);
    if (tx.transactionDate.startsWith(prevYm)) {
      if (tx.type === 'expense') {
        prevExpPaise += p;
        prevCatPaise.set(tx.category, (prevCatPaise.get(tx.category) ?? 0) + p);
      } else {
        prevIncPaise += p;
      }
    } else if (tx.transactionDate.startsWith(currYm) && tx.type === 'expense') {
      currCatPaise.set(tx.category, (currCatPaise.get(tx.category) ?? 0) + p);
    }
  }

  const currExpPaise = toPaise(summary.monthlyExpenses);
  const deltaPaise = currExpPaise - prevExpPaise;
  const changePercent =
    prevExpPaise > 0 ? Number(((deltaPaise / prevExpPaise) * 100).toFixed(1)) : 0;

  const allCats = new Set([...currCatPaise.keys(), ...prevCatPaise.keys()]);
  const categoryChangesVsLastMonth = Array.from(allCats)
    .map((category) => {
      const c = currCatPaise.get(category) ?? 0;
      const p = prevCatPaise.get(category) ?? 0;
      return {
        category,
        current: fromPaise(c),
        previous: fromPaise(p),
        delta: fromPaise(c - p),
      };
    })
    .sort((a, b) => b.delta - a.delta);

  const groupSummaries = groups.map((g) => {
    const ownerMember = g.members.find(
      (m) => m.userId === user.id || m.name.toLowerCase() === user.name.toLowerCase()
    );
    const bal = ownerMember
      ? g.balances.find((b) => b.memberId === ownerMember.id)?.netBalance ?? 0
      : 0;
    return {
      name: g.name,
      totalSpend: g.totalGroupSpend,
      outstandingTotal: g.outstandingTotal,
      userNetBalance: bal,
    };
  });

  const recentExpenses = transactions
    .filter((t) => t.transactionDate.startsWith(currYm) && t.type === 'expense')
    .slice(0, 12)
    .map((t) => ({
      title: t.title,
      category: t.category,
      amount: t.amount,
      date: t.transactionDate,
    }));

  return {
    userName: user.name,
    selectedPeriod: currYm,
    previousPeriod: prevYm,
    monthlyIncome: summary.monthlyIncome,
    monthlyExpenses: summary.monthlyExpenses,
    remainingAmount: summary.remainingAmount,
    previousMonthExpenses: fromPaise(prevExpPaise),
    previousMonthIncome: fromPaise(prevIncPaise),
    expenseChangeAmount: fromPaise(deltaPaise),
    expenseChangePercent: changePercent,
    highestCategory: summary.categoryBreakdown[0] ?? null,
    categoryTotals: summary.categoryBreakdown,
    categoryChangesVsLastMonth,
    budgets: summary.budgets.map((b) => ({
      category: b.category,
      limit: b.limitAmount,
      spent: b.spentAmount,
      remaining: b.remainingAmount,
      utilizationPercent: b.utilizationPercent,
      status: b.status,
    })),
    groups: groupSummaries,
    recentExpenses,
  };
}

function computeBudgetRecommendations(transactions: Transaction[], budgets: Budget[], month: number, year: number) {
  // Average monthly spending per category across up to last 3 months
  const months = new Set<string>();
  for (let offset = -2; offset <= 0; offset++) {
    const d = new Date(Date.UTC(year, month - 1 + offset, 1));
    months.add(getMonthKey(d.getUTCFullYear(), d.getUTCMonth() + 1));
  }

  const catSumPaise = new Map<string, number>();
  const activeMonthsPerCat = new Map<string, Set<string>>();

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const ym = tx.transactionDate.slice(0, 7);
    if (!months.has(ym)) continue;
    catSumPaise.set(tx.category, (catSumPaise.get(tx.category) ?? 0) + toPaise(tx.amount));
    if (!activeMonthsPerCat.has(tx.category)) activeMonthsPerCat.set(tx.category, new Set());
    activeMonthsPerCat.get(tx.category)!.add(ym);
  }

  const existingBudgetMap = new Map(
    budgets.filter((b) => b.month === month && b.year === year).map((b) => [b.category, b.limitAmount])
  );

  return Array.from(catSumPaise.entries())
    .map(([category, sumPaise]) => {
      const monthCount = Math.max(1, activeMonthsPerCat.get(category)?.size ?? 1);
      const avg = fromPaise(Math.round(sumPaise / monthCount));
      // Round recommended limit cleanly to nearest ₹100 with a 10% buffer
      const recommendedLimit = Math.max(500, Math.ceil((avg * 1.1) / 100) * 100);
      const existing = existingBudgetMap.get(category as Budget['category']);
      const reason = existing
        ? `Your recent monthly average is ${avg.toFixed(0)} (current budget: ${existing.toFixed(0)}).`
        : `Based on an average of ${avg.toFixed(0)}/month across recent transactions.`;
      return {
        category,
        recommendedLimit,
        currentAverage: avg,
        reason,
      };
    })
    .sort((a, b) => b.currentAverage - a.currentAverage)
    .slice(0, 5);
}

function answerDeterministically(question: string, snap: FinancialContextSnapshot): string {
  const q = question.toLowerCase();

  // Policy guardrail: refuse investment or loan recommendations
  if (/\b(invest|stock|crypto|bitcoin|mutual fund|sip|loan|emi|borrow|mortgage|credit line|trading)\b/.test(q)) {
    return (
      'I cannot provide investment, stock, crypto, or loan recommendations. ' +
      `However, based on your actual ${snap.selectedPeriod} data, your income is ${snap.monthlyIncome.toFixed(2)}, ` +
      `expenses are ${snap.monthlyExpenses.toFixed(2)}, and your remaining net balance for the month is ${snap.remainingAmount.toFixed(2)}.`
    );
  }

  // Specific category spending query
  for (const cat of TRANSACTION_CATEGORIES) {
    if (q.includes(cat.toLowerCase())) {
      const found = snap.categoryTotals.find((c) => c.category.toLowerCase() === cat.toLowerCase());
      const budget = snap.budgets.find((b) => b.category.toLowerCase() === cat.toLowerCase());
      if (!found) {
        return `You have ₹0.00 recorded in ${cat} expenses for ${snap.selectedPeriod}.`;
      }
      const budgetNote = budget
        ? ` That uses ${budget.utilizationPercent}% of your ${budget.limit.toFixed(2)} ${cat} budget (${budget.remaining.toFixed(2)} remaining).`
        : '';
      return `In ${snap.selectedPeriod}, you spent ${found.amount.toFixed(2)} on ${found.category} (${found.percentage}% of total monthly expenses).${budgetNote}`;
    }
  }

  // Highest / largest category
  if (/(highest|largest|biggest|most|top).*(category|expense|spend)/.test(q) || /what did i spend most on/.test(q)) {
    if (!snap.highestCategory) {
      return `No expenses are recorded for ${snap.selectedPeriod} yet.`;
    }
    const second = snap.categoryTotals[1];
    const extra = second
      ? ` The second-largest category is ${second.category} at ${second.amount.toFixed(2)} (${second.percentage}%).`
      : '';
    return `Your highest expense category in ${snap.selectedPeriod} is ${snap.highestCategory.category} at ${snap.highestCategory.amount.toFixed(2)} (${snap.highestCategory.percentage}% of monthly expenses).${extra}`;
  }

  // Compare with last month / which expenses increased
  if (/compare|last month|previous month|increase|increased|higher|trend/.test(q)) {
    const direction =
      snap.expenseChangeAmount > 0
        ? `increased by ${snap.expenseChangeAmount.toFixed(2)} (${snap.expenseChangePercent}%)`
        : snap.expenseChangeAmount < 0
        ? `decreased by ${Math.abs(snap.expenseChangeAmount).toFixed(2)} (${Math.abs(snap.expenseChangePercent)}%)`
        : 'stayed identical';

    const risers = snap.categoryChangesVsLastMonth.filter((c) => c.delta > 0).slice(0, 3);
    const riserText =
      risers.length > 0
        ? ` Categories that increased: ${risers
            .map((r) => `${r.category} (+${r.delta.toFixed(2)}, from ${r.previous.toFixed(2)} to ${r.current.toFixed(2)})`)
            .join('; ')}.`
        : ' No expense categories increased compared to last month.';

    return `In ${snap.selectedPeriod}, your expenses are ${snap.monthlyExpenses.toFixed(2)} vs ${snap.previousMonthExpenses.toFixed(2)} in ${snap.previousPeriod} — overall spending ${direction}.${riserText}`;
  }

  // Remaining money / balance / savings
  if (/remaining|left|balance|save|saving/.test(q)) {
    const rate =
      snap.monthlyIncome > 0
        ? `${((snap.remainingAmount / snap.monthlyIncome) * 100).toFixed(1)}% of income`
        : 'N/A';
    return `For ${snap.selectedPeriod}, your income is ${snap.monthlyIncome.toFixed(2)} and your expenses are ${snap.monthlyExpenses.toFixed(2)}, leaving ${snap.remainingAmount.toFixed(2)} remaining (${rate}).`;
  }

  // Group balances
  if (/group|owe|split|friend|settlement/.test(q)) {
    if (snap.groups.length === 0) {
      return 'You do not have any expense groups yet.';
    }
    const parts = snap.groups.map((g) => {
      const status =
        g.userNetBalance > 0
          ? `you are owed ${g.userNetBalance.toFixed(2)}`
          : g.userNetBalance < 0
          ? `you owe ${Math.abs(g.userNetBalance).toFixed(2)}`
          : 'all settled';
      return `${g.name}: total spend ${g.totalSpend.toFixed(2)}, ${status}`;
    });
    return `Here are your group balances: ${parts.join(' | ')}.`;
  }

  // Total spend / summary
  if (/how much.*spend|total.*spend|summary|overview|budget/.test(q)) {
    const budgetAlerts = snap.budgets.filter((b) => b.status !== 'healthy');
    const alertLine =
      budgetAlerts.length > 0
        ? ` Attention: ${budgetAlerts.map((b) => `${b.category} is at ${b.utilizationPercent}%`).join(', ')}.`
        : ' All category budgets are currently within healthy limits.';
    const topLine = snap.highestCategory
      ? ` Top category: ${snap.highestCategory.category} (${snap.highestCategory.amount.toFixed(2)}).`
      : '';
    return `In ${snap.selectedPeriod}, you spent ${snap.monthlyExpenses.toFixed(2)} against ${snap.monthlyIncome.toFixed(2)} income, leaving ${snap.remainingAmount.toFixed(2)}.${topLine}${alertLine}`;
  }

  // Default grounded summary
  const topCats = snap.categoryTotals
    .slice(0, 3)
    .map((c) => `${c.category}: ${c.amount.toFixed(2)}`)
    .join(', ');
  return `Based on your ${snap.selectedPeriod} records: Income is ${snap.monthlyIncome.toFixed(2)}, Expenses are ${snap.monthlyExpenses.toFixed(2)}, and Remaining balance is ${snap.remainingAmount.toFixed(2)}. Top categories: ${topCats || 'None recorded yet'}. Try asking about a specific category, budget status, month-over-month comparison, or group balances.`;
}

async function callGemini(systemPrompt: string, userPrompt: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0.25,
        maxOutputTokens: 500,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) throw new Error('Empty response from Gemini API.');
  return text;
}

export async function generateAiInsights(
  user: User,
  transactions: Transaction[],
  budgets: Budget[],
  groups: GroupDetails[],
  month: number,
  year: number
): Promise<AiInsightsResponse> {
  const snap = buildSnapshot(user, transactions, budgets, groups, month, year);
  const summaryData = buildDashboardSummary(transactions, budgets, month, year);
  const recommendations = computeBudgetRecommendations(transactions, budgets, month, year);

  const highlights: string[] = [];
  if (snap.monthlyIncome > 0) {
    const savingsPct = ((snap.remainingAmount / snap.monthlyIncome) * 100).toFixed(1);
    highlights.push(
      `Net remaining for ${snap.selectedPeriod} is ${snap.remainingAmount.toFixed(2)} (${savingsPct}% of ${snap.monthlyIncome.toFixed(2)} income).`
    );
  }
  if (snap.highestCategory) {
    highlights.push(
      `${snap.highestCategory.category} is your largest expense at ${snap.highestCategory.amount.toFixed(2)} (${snap.highestCategory.percentage}% of monthly spend).`
    );
  }
  if (snap.previousMonthExpenses > 0) {
    const verb = snap.expenseChangeAmount >= 0 ? 'up' : 'down';
    highlights.push(
      `Total spending is ${verb} ${Math.abs(snap.expenseChangePercent)}% (${Math.abs(snap.expenseChangeAmount).toFixed(2)}) compared to ${snap.previousPeriod}.`
    );
  }

  let summaryText = `In ${snap.selectedPeriod}, you recorded ${snap.monthlyIncome.toFixed(2)} in income and ${snap.monthlyExpenses.toFixed(2)} in expenses, leaving ${snap.remainingAmount.toFixed(2)}.`;
  let mode: AiInsightsResponse['mode'] = 'deterministic';
  let modelLabel = 'Deterministic Engine (No LLM API Key Configured)';

  if (isAiConfigured()) {
    try {
      const systemPrompt =
        'You are Smart Assistant, a concise personal finance analyst for Split Smart. ' +
        'Use ONLY the exact numbers in the JSON data provided. Never invent transactions, balances, or percentages. ' +
        'Never recommend investments, stocks, crypto, or loans. Write 2-3 clear sentences summarizing the month.';
      summaryText = await callGemini(systemPrompt, JSON.stringify(snap));
      mode = 'gemini';
      modelLabel = `Gemini (${env.geminiModel})`;
    } catch {
      modelLabel = 'Deterministic Fallback (Gemini API Unavailable)';
    }
  }

  return {
    mode,
    modelLabel,
    summary: summaryText,
    highlights,
    budgetRecommendations: recommendations,
    alerts: summaryData.alerts.map((a) => ({
      severity: a.severity,
      title: a.title,
      message: a.message,
    })),
  };
}

export async function answerAiChat(
  user: User,
  transactions: Transaction[],
  budgets: Budget[],
  groups: GroupDetails[],
  question: string,
  month: number,
  year: number
): Promise<AiChatResponse> {
  const snap = buildSnapshot(user, transactions, budgets, groups, month, year);

  if (isAiConfigured()) {
    try {
      const systemPrompt =
        'You are Smart Assistant inside Split Smart. Answer the user question using ONLY the authenticated financial snapshot JSON. ' +
        'Do NOT invent any transactions, balances, or statistics. Do NOT give investment, stock, crypto, or loan recommendations—politely decline if asked. ' +
        'Be concise, helpful, and quote exact figures from the snapshot.';
      const answer = await callGemini(
        systemPrompt,
        `Financial Snapshot JSON:\n${JSON.stringify(snap)}\n\nUser Question: ${question}`
      );
      return {
        mode: 'gemini',
        modelLabel: `Gemini (${env.geminiModel})`,
        answer,
        referencedPeriod: snap.selectedPeriod,
      };
    } catch (err) {
      const fallbackAnswer = answerDeterministically(question, snap);
      return {
        mode: 'deterministic',
        modelLabel: 'Deterministic Fallback (LLM Request Failed)',
        answer: fallbackAnswer,
        referencedPeriod: snap.selectedPeriod,
        disclaimer: `Live LLM call failed (${err instanceof Error ? err.message : 'unknown error'}); answered using verified local calculations.`,
      };
    }
  }

  return {
    mode: 'deterministic',
    modelLabel: 'Deterministic Assistant (No LLM API Key Configured)',
    answer: answerDeterministically(question, snap),
    referencedPeriod: snap.selectedPeriod,
    disclaimer:
      'Running in deterministic mode using your real account records because GEMINI_API_KEY is not configured on the server.',
  };
}
