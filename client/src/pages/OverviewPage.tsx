import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  PiggyBank,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { CurrencyCode, DashboardResponse, NavTab, Transaction } from '../types';
import { CATEGORY_COLORS, formatCurrency, formatShortDate, getMonthLabel } from '../utils/format';

interface OverviewPageProps {
  data: DashboardResponse | null;
  loading: boolean;
  currency: CurrencyCode;
  month: number;
  year: number;
  onNavigate: (tab: NavTab) => void;
  onEditTransaction: (tx: Transaction) => void;
  onQuickAddIncome: () => void;
  onQuickAddExpense: () => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  data,
  loading,
  currency,
  month,
  year,
  onNavigate,
  onEditTransaction,
  onQuickAddIncome,
  onQuickAddExpense,
}) => {
  const { user } = useAuth();

  if (loading || !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-20 rounded-2xl bg-[#192A3E]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-[#192A3E]" />
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-80 rounded-2xl bg-[#192A3E]" />
          <div className="h-80 rounded-2xl bg-[#192A3E]" />
        </div>
      </div>
    );
  }

  const summaryCards = [
    {
      label: 'Total Balance',
      value: formatCurrency(data.totalBalance, currency),
      sub: `Net savings rate ${data.savingsRatePercent}% this month`,
      icon: Wallet,
      accent: '#65A9FF',
      badge: 'All-time net',
    },
    {
      label: 'Total Income',
      value: formatCurrency(data.monthlyIncome, currency),
      sub: `${getMonthLabel(month, year)} inflow`,
      icon: ArrowUpRight,
      accent: '#21C58E',
      badge: 'Income',
    },
    {
      label: 'Total Expenses',
      value: formatCurrency(data.monthlyExpenses, currency),
      sub: `${data.categoryBreakdown.length} active spending categories`,
      icon: ArrowDownRight,
      accent: '#F87171',
      badge: 'Outflow',
    },
    {
      label: 'Remaining Monthly Budget',
      value:
        data.totalBudgetLimit > 0
          ? formatCurrency(data.remainingMonthlyBudget, currency)
          : formatCurrency(data.remainingAmount, currency),
      sub:
        data.totalBudgetLimit > 0
          ? `${formatCurrency(data.totalBudgetSpent, currency)} spent of ${formatCurrency(data.totalBudgetLimit, currency)} budgeted`
          : `${formatCurrency(data.monthlySavings, currency)} net monthly savings`,
      icon: PiggyBank,
      accent: '#A78BFA',
      badge: data.totalBudgetLimit > 0 ? 'Budget left' : 'Net left',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#142236] via-[#192A3E] to-[#142236] border border-[#293B50] p-5"
      >
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F5F7FA]">
              Welcome back, {user?.name}
            </h1>
            {user?.isDemo && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#21C58E]/15 text-[#21C58E] border border-[#21C58E]/30">
                Sample Demo Data
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[#A9B7C7] mt-1">
            Financial snapshot for <span className="text-[#F5F7FA] font-medium">{getMonthLabel(month, year)}</span> — remaining monthly cashflow:{' '}
            <span className="text-[#21C58E] font-semibold tabular-nums">
              {formatCurrency(data.remainingAmount, currency)}
            </span>
            .
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onQuickAddIncome}
            className="px-3.5 py-2 rounded-xl bg-[#101B2D] hover:bg-[#192A3E] border border-[#293B50] text-xs font-medium text-[#21C58E] transition-colors"
          >
            + Add Income
          </button>
          <button
            type="button"
            onClick={onQuickAddExpense}
            className="px-3.5 py-2 rounded-xl bg-[#21C58E] hover:bg-[#1bb07e] text-[#091522] text-xs font-semibold transition-colors"
          >
            + Add Expense
          </button>
        </div>
      </motion.div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {summaryCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.04 }}
              className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card hover:border-[#354C67] transition-colors"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-[#A9B7C7]">{card.label}</span>
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: `${card.accent}1A`, color: card.accent }}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-[#F5F7FA] tabular-nums tracking-tight">
                {card.value}
              </p>
              <p className="text-[11px] text-[#A9B7C7] mt-1.5 truncate">{card.sub}</p>
            </motion.div>
          );
        })}
      </div>

      {/* Main Charts Grid */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Income vs Expense + Daily Expense */}
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-[#F5F7FA]">Income vs Expenses</h2>
                <p className="text-xs text-[#A9B7C7]">6-month cashflow comparison</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="text-xs text-[#65A9FF] hover:underline flex items-center gap-1"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                Full Analytics
              </button>
            </div>

            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthlySeries} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#293B50" vertical={false} />
                  <XAxis dataKey="label" stroke="#A9B7C7" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#A9B7C7" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#142236',
                      borderColor: '#293B50',
                      borderRadius: '12px',
                      color: '#F5F7FA',
                      fontSize: '12px',
                    }}
                    formatter={(value: number) => formatCurrency(value, currency)}
                  />
                  <Bar dataKey="income" name="Income" fill="#21C58E" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#F87171" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-[#F5F7FA]">
                  Daily Spending — {getMonthLabel(month, year)}
                </h2>
                <p className="text-xs text-[#A9B7C7]">Day-by-day expense cadence</p>
              </div>
            </div>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.dailyExpenseSeries}>
                  <defs>
                    <linearGradient id="dailyExpGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#65A9FF" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#65A9FF" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#293B50" vertical={false} />
                  <XAxis dataKey="day" stroke="#A9B7C7" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#A9B7C7" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#142236',
                      borderColor: '#293B50',
                      borderRadius: '12px',
                      color: '#F5F7FA',
                      fontSize: '12px',
                    }}
                    formatter={(value: number) => [formatCurrency(value, currency), 'Spent']}
                    labelFormatter={(label) => `Day ${label}`}
                  />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="#65A9FF"
                    strokeWidth={2}
                    fill="url(#dailyExpGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right Column: Category Pie + AI Quick Card + Recurring */}
        <div className="lg:col-span-4 space-y-6">
          {/* Spending by Category */}
          <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
            <h2 className="text-sm font-semibold text-[#F5F7FA] mb-1">Spending by Category</h2>
            <p className="text-xs text-[#A9B7C7] mb-3">{getMonthLabel(month, year)} distribution</p>

            {data.categoryBreakdown.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#A9B7C7]">
                No expenses recorded in this month yet.
              </div>
            ) : (
              <>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.categoryBreakdown}
                        dataKey="amount"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={70}
                        paddingAngle={3}
                      >
                        {data.categoryBreakdown.map((entry) => (
                          <Cell
                            key={entry.category}
                            fill={CATEGORY_COLORS[entry.category] || '#65A9FF'}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#142236',
                          borderColor: '#293B50',
                          borderRadius: '12px',
                          color: '#F5F7FA',
                          fontSize: '12px',
                        }}
                        formatter={(value: number) => formatCurrency(value, currency)}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-2 mt-2">
                  {data.categoryBreakdown.slice(0, 5).map((cat) => (
                    <div key={cat.category} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: CATEGORY_COLORS[cat.category] || '#65A9FF' }}
                        />
                        <span className="text-[#F5F7FA] truncate">{cat.category}</span>
                      </div>
                      <span className="text-[#A9B7C7] tabular-nums">
                        {formatCurrency(cat.amount, currency)} ({cat.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* AI Assistant Highlight */}
          <div className="rounded-2xl bg-gradient-to-br from-[#192A3E] to-[#142236] border border-[#A78BFA]/35 p-5 shadow-glowViolet">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#A78BFA]" />
                <h2 className="text-sm font-semibold text-[#F5F7FA]">Smart Assistant</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="text-xs text-[#A78BFA] hover:underline font-medium"
              >
                Ask AI →
              </button>
            </div>
            <p className="text-xs text-[#A9B7C7] leading-relaxed">
              {data.categoryBreakdown[0]
                ? `Your top spend this month is ${data.categoryBreakdown[0].category} (${formatCurrency(
                    data.categoryBreakdown[0].amount,
                    currency
                  )}). ${
                    data.alerts.length > 0
                      ? data.alerts[0].message
                      : 'All tracked budgets are currently healthy.'
                  }`
                : 'Add transactions to unlock personalized spending and budget insights.'}
            </p>
          </div>

          {/* Upcoming Recurring Payments */}
          <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#65A9FF]" />
                <h2 className="text-sm font-semibold text-[#F5F7FA]">Recurring Payments</h2>
              </div>
            </div>
            {data.upcomingRecurring.length === 0 ? (
              <p className="text-xs text-[#A9B7C7]">
                Mark bills or subscriptions as recurring to track them here.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.upcomingRecurring.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl bg-[#101B2D]/70 border border-[#293B50] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#F5F7FA] truncate">{item.title}</p>
                      <p className="text-[11px] text-[#A9B7C7]">
                        Day {item.dueDay} · {item.paymentMethod}
                      </p>
                    </div>
                    <span className="font-semibold text-[#F5F7FA] tabular-nums">
                      {formatCurrency(item.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Transactions + Budget Progress + Group Balances */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Recent Transactions */}
        <div className="lg:col-span-6 rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#F5F7FA]">Recent Transactions</h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs text-[#21C58E] hover:underline font-medium"
            >
              View All
            </button>
          </div>
          {data.recentTransactions.length === 0 ? (
            <p className="text-xs text-[#A9B7C7] py-6 text-center">
              No transactions recorded for {getMonthLabel(month, year)}.
            </p>
          ) : (
            <div className="space-y-2">
              {data.recentTransactions.slice(0, 6).map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onEditTransaction(tx)}
                  className="w-full flex items-center justify-between rounded-xl bg-[#101B2D]/60 hover:bg-[#101B2D] border border-[#293B50] px-3.5 py-2.5 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-medium text-[#F5F7FA] truncate">
                      {tx.title}
                    </p>
                    <p className="text-[11px] text-[#A9B7C7]">
                      {tx.category} · {formatShortDate(tx.transactionDate)} · {tx.paymentMethod}
                    </p>
                  </div>
                  <span
                    className={`text-xs sm:text-sm font-semibold tabular-nums shrink-0 ml-3 ${
                      tx.type === 'income' ? 'text-[#21C58E]' : 'text-[#F87171]'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(tx.amount, currency)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Budget Progress */}
        <div className="lg:col-span-3 rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#F5F7FA]">Budget Utilization</h2>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="text-xs text-[#21C58E] hover:underline font-medium"
            >
              Manage
            </button>
          </div>
          {data.budgets.length === 0 ? (
            <p className="text-xs text-[#A9B7C7] py-6 text-center">
              No budgets set for this month.
            </p>
          ) : (
            <div className="space-y-3.5">
              {data.budgets.slice(0, 5).map((b) => {
                const barColor =
                  b.status === 'exceeded'
                    ? '#F87171'
                    : b.status === 'warning'
                    ? '#FBBF24'
                    : '#21C58E';
                return (
                  <div key={b.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#F5F7FA]">{b.category}</span>
                      <span className="text-[#A9B7C7] tabular-nums">
                        {formatCurrency(b.spentAmount, currency)} / {formatCurrency(b.limitAmount, currency)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#101B2D] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, b.utilizationPercent)}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Group Balances */}
        <div className="lg:col-span-3 rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#65A9FF]" />
              <h2 className="text-sm font-semibold text-[#F5F7FA]">Group Balances</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('split')}
              className="text-xs text-[#65A9FF] hover:underline font-medium"
            >
              Split
            </button>
          </div>
          {data.groupBalances.length === 0 ? (
            <p className="text-xs text-[#A9B7C7] py-6 text-center">No active groups yet.</p>
          ) : (
            <div className="space-y-2.5">
              {data.groupBalances.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onNavigate('split')}
                  className="w-full text-left rounded-xl bg-[#101B2D]/60 hover:bg-[#101B2D] border border-[#293B50] p-3 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#F5F7FA] truncate">{g.name}</span>
                    <span className="text-[11px] text-[#A9B7C7]">{g.memberCount} members</span>
                  </div>
                  <p
                    className={`text-xs font-semibold mt-1 tabular-nums ${
                      g.myNetBalance > 0
                        ? 'text-[#21C58E]'
                        : g.myNetBalance < 0
                        ? 'text-[#F87171]'
                        : 'text-[#A9B7C7]'
                    }`}
                  >
                    {g.myNetBalance > 0
                      ? `You are owed ${formatCurrency(g.myNetBalance, currency)}`
                      : g.myNetBalance < 0
                      ? `You owe ${formatCurrency(Math.abs(g.myNetBalance), currency)}`
                      : 'All settled up'}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
