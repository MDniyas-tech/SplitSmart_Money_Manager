import React from 'react';
import { Download, FileText } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnalyticsResponse, CurrencyCode } from '../types';
import { CATEGORY_COLORS, formatCurrency, getMonthLabel } from '../utils/format';

interface AnalyticsPageProps {
  data: AnalyticsResponse | null;
  loading: boolean;
  currency: CurrencyCode;
  month: number;
  year: number;
  monthsRange: number;
  onMonthsRangeChange: (months: number) => void;
  onExportCsv: () => Promise<void>;
  onExportReport: () => Promise<void>;
}

const tooltipStyle = {
  backgroundColor: '#142236',
  borderColor: '#293B50',
  borderRadius: '12px',
  color: '#F5F7FA',
  fontSize: '12px',
};

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({
  data,
  loading,
  currency,
  month,
  year,
  monthsRange,
  onMonthsRangeChange,
  onExportCsv,
  onExportReport,
}) => {
  if (loading || !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-16 rounded-2xl bg-[#192A3E]" />
        <div className="grid lg:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-72 rounded-2xl bg-[#192A3E]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#F5F7FA]">Analytics & Reports</h1>
          <p className="text-xs text-[#A9B7C7]">
            Interactive trends, category comparisons, and exports centered on {getMonthLabel(month, year)}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-[#142236] border border-[#293B50] p-1">
            {[3, 6, 12].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onMonthsRangeChange(m)}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  monthsRange === m
                    ? 'bg-[#192A3E] text-[#21C58E]'
                    : 'text-[#A9B7C7] hover:text-[#F5F7FA]'
                }`}
              >
                {m}M
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void onExportCsv()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#192A3E] hover:bg-[#1F334B] border border-[#293B50] text-xs font-medium text-[#F5F7FA]"
          >
            <Download className="w-3.5 h-3.5 text-[#21C58E]" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => void onExportReport()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#65A9FF] hover:bg-[#5398f0] text-[#091522] text-xs font-semibold"
          >
            <FileText className="w-3.5 h-3.5" />
            Monthly Report
          </button>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Monthly Income vs Expenses */}
        <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
          <h2 className="text-sm font-semibold text-[#F5F7FA] mb-1">Monthly Income vs Expenses</h2>
          <p className="text-xs text-[#A9B7C7] mb-4">Cashflow across the past {data.monthsCount} months</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyIncomeVsExpenses}>
                <CartesianGrid strokeDasharray="3 3" stroke="#293B50" vertical={false} />
                <XAxis dataKey="label" stroke="#A9B7C7" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#A9B7C7" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => formatCurrency(v, currency)} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="income" name="Income" fill="#21C58E" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#F87171" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Savings Trends */}
        <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
          <h2 className="text-sm font-semibold text-[#F5F7FA] mb-1">Savings Trends</h2>
          <p className="text-xs text-[#A9B7C7] mb-4">Monthly retained net surplus</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthlyIncomeVsExpenses}>
                <defs>
                  <linearGradient id="savingsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#21C58E" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#21C58E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#293B50" vertical={false} />
                <XAxis dataKey="label" stroke="#A9B7C7" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#A9B7C7" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => formatCurrency(v, currency)} />
                <Area
                  type="monotone"
                  dataKey="savings"
                  name="Net Savings"
                  stroke="#21C58E"
                  strokeWidth={2.5}
                  fill="url(#savingsGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Weekly Spending Trends */}
        <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
          <h2 className="text-sm font-semibold text-[#F5F7FA] mb-1">Weekly Spending Trends</h2>
          <p className="text-xs text-[#A9B7C7] mb-4">Spending distribution across weeks of {getMonthLabel(month, year)}</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.weeklySpendingTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#293B50" vertical={false} />
                <XAxis dataKey="weekLabel" stroke="#A9B7C7" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#A9B7C7" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => formatCurrency(v, currency)} />
                <Line
                  type="monotone"
                  dataKey="amount"
                  name="Weekly Spend"
                  stroke="#A78BFA"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#A78BFA' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category-wise Expense Breakdown */}
        <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
          <h2 className="text-sm font-semibold text-[#F5F7FA] mb-1">Category-wise Expense Breakdown</h2>
          <p className="text-xs text-[#A9B7C7] mb-4">{getMonthLabel(month, year)} share by category</p>
          {data.categoryBreakdown.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#A9B7C7]">
              No expenses recorded for this month.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4 items-center h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.categoryBreakdown}
                    dataKey="amount"
                    nameKey="category"
                    innerRadius={45}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {data.categoryBreakdown.map((c) => (
                      <Cell key={c.category} fill={CATEGORY_COLORS[c.category] || '#65A9FF'} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => formatCurrency(v, currency)} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2 overflow-y-auto max-h-56 pr-1">
                {data.categoryBreakdown.map((c) => (
                  <div key={c.category} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: CATEGORY_COLORS[c.category] || '#65A9FF' }}
                      />
                      <span className="text-[#F5F7FA]">{c.category}</span>
                    </div>
                    <span className="text-[#A9B7C7] tabular-nums">
                      {formatCurrency(c.amount, currency)} ({c.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Month-over-Month Category Comparison */}
        <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
          <h2 className="text-sm font-semibold text-[#F5F7FA] mb-1">Month-over-Month Comparison</h2>
          <p className="text-xs text-[#A9B7C7] mb-4">Current month vs previous month by category</p>
          {data.monthComparison.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#A9B7C7]">
              Not enough category data to compare yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthComparison}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#293B50" vertical={false} />
                  <XAxis dataKey="category" stroke="#A9B7C7" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#A9B7C7" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => formatCurrency(v, currency)} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="previousMonth" name="Previous Month" fill="#65A9FF" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="currentMonth" name="Current Month" fill="#21C58E" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Group Spending Overview */}
        <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
          <h2 className="text-sm font-semibold text-[#F5F7FA] mb-1">Group Spending Overview</h2>
          <p className="text-xs text-[#A9B7C7] mb-4">Total spend vs unsettled balances across your groups</p>
          {data.groupOverview.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#A9B7C7]">
              No group expenses recorded yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.groupOverview}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#293B50" vertical={false} />
                  <XAxis dataKey="groupName" stroke="#A9B7C7" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#A9B7C7" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => formatCurrency(v, currency)} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="totalSpend" name="Total Spend" fill="#65A9FF" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="outstandingTotal" name="Unsettled" fill="#FBBF24" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
