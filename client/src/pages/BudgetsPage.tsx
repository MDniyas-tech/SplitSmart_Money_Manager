import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Edit2, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { BUDGET_CATEGORIES, BudgetCategory, BudgetWithUsage, CurrencyCode } from '../types';
import { formatCurrency, getMonthLabel } from '../utils/format';

interface BudgetsPageProps {
  budgets: BudgetWithUsage[];
  loading: boolean;
  currency: CurrencyCode;
  month: number;
  year: number;
  onSaveBudget: (category: BudgetCategory, limitAmount: number) => Promise<void>;
  onDeleteBudget: (budget: BudgetWithUsage) => void;
}

export const BudgetsPage: React.FC<BudgetsPageProps> = ({
  budgets,
  loading,
  currency,
  month,
  year,
  onSaveBudget,
  onDeleteBudget,
}) => {
  const [category, setCategory] = useState<BudgetCategory>('Food');
  const [limitAmount, setLimitAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const totalLimit = budgets.reduce((s, b) => s + b.limitAmount, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.spentAmount, 0);
  const overallUtil = totalLimit > 0 ? Math.min(100, Math.round((totalSpent / totalLimit) * 100)) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const val = Number(limitAmount);
    if (!Number.isFinite(val) || val <= 0) {
      setError('Budget limit must be greater than zero.');
      return;
    }
    setSaving(true);
    try {
      await onSaveBudget(category, Math.round(val * 100) / 100);
      setLimitAmount('');
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save budget.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#F5F7FA]">My Budgets</h1>
          <p className="text-xs text-[#A9B7C7]">
            Monthly category limits for {getMonthLabel(month, year)} — dynamically tracked against your expenses.
          </p>
        </div>
        <div className="rounded-xl bg-[#192A3E] border border-[#293B50] px-4 py-2 text-xs">
          <span className="text-[#A9B7C7]">Overall utilization: </span>
          <span className="font-bold text-[#F5F7FA] tabular-nums">
            {formatCurrency(totalSpent, currency)} / {formatCurrency(totalLimit, currency)} ({overallUtil}%)
          </span>
        </div>
      </div>

      {/* Add / Edit Budget Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 flex flex-col md:flex-row md:items-end gap-4"
      >
        <div className="flex-1">
          <label className="block text-xs font-medium text-[#A9B7C7] mb-1.5">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as BudgetCategory)}
            className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2.5 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
          >
            {BUDGET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1">
          <label className="block text-xs font-medium text-[#A9B7C7] mb-1.5">
            Monthly Limit ({currency})
          </label>
          <input
            type="number"
            min="1"
            step="0.01"
            value={limitAmount}
            onChange={(e) => setLimitAmount(e.target.value)}
            placeholder="e.g., 5000"
            required
            className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2.5 text-sm text-[#F5F7FA] placeholder-[#73859B] focus:outline-none focus:border-[#21C58E] tabular-nums"
          />
        </div>

        <div className="flex items-center gap-2">
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setLimitAmount('');
              }}
              className="px-4 py-2.5 rounded-xl border border-[#293B50] text-xs font-medium text-[#A9B7C7] hover:text-[#F5F7FA]"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#21C58E] hover:bg-[#1bb07e] text-[#091522] text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Saving...' : editingId ? 'Update Budget' : 'Set Monthly Budget'}
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-xl bg-[#F87171]/10 border border-[#F87171]/40 px-4 py-2.5 text-xs text-[#F87171]">
          {error}
        </div>
      )}

      {/* Budget Cards Grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-[#192A3E] animate-pulse" />
          ))}
        </div>
      ) : budgets.length === 0 ? (
        <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-12 text-center">
          <PiggyBank className="w-9 h-9 text-[#73859B] mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-[#F5F7FA]">No monthly budgets yet</h3>
          <p className="text-xs text-[#A9B7C7] mt-1">
            Create category spending limits above to monitor utilization and alerts.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {budgets.map((b, idx) => {
            const barColor =
              b.status === 'exceeded'
                ? '#F87171'
                : b.status === 'warning'
                ? '#FBBF24'
                : '#21C58E';

            return (
              <motion.div
                key={b.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.04 }}
                className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-[#F5F7FA]">{b.category}</h3>
                      <p className="text-xs text-[#A9B7C7] mt-0.5 tabular-nums">
                        Limit: {formatCurrency(b.limitAmount, currency)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setCategory(b.category);
                          setLimitAmount(String(b.limitAmount));
                          setEditingId(b.id);
                        }}
                        className="p-1.5 rounded-lg text-[#A9B7C7] hover:text-[#65A9FF] hover:bg-[#101B2D]"
                        aria-label={`Edit ${b.category} budget`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBudget(b)}
                        className="p-1.5 rounded-lg text-[#A9B7C7] hover:text-[#F87171] hover:bg-[#101B2D]"
                        aria-label={`Delete ${b.category} budget`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#A9B7C7]">
                        Spent:{' '}
                        <strong className="text-[#F5F7FA] tabular-nums">
                          {formatCurrency(b.spentAmount, currency)}
                        </strong>
                      </span>
                      <span className="font-semibold tabular-nums" style={{ color: barColor }}>
                        {b.utilizationPercent}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#101B2D] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, b.utilizationPercent)}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#293B50] flex items-center justify-between text-xs">
                  {b.status === 'exceeded' ? (
                    <span className="inline-flex items-center gap-1.5 text-[#F87171] font-medium">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Exceeded by {formatCurrency(Math.abs(b.remainingAmount), currency)}
                    </span>
                  ) : b.status === 'warning' ? (
                    <span className="inline-flex items-center gap-1.5 text-[#FBBF24] font-medium">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {formatCurrency(b.remainingAmount, currency)} left (approaching limit)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[#21C58E] font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {formatCurrency(b.remainingAmount, currency)} remaining
                    </span>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
