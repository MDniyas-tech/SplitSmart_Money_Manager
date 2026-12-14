import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, Edit2, Filter, Plus, Search, Trash2 } from 'lucide-react';
import { CurrencyCode, Transaction, TRANSACTION_CATEGORIES } from '../types';
import { CATEGORY_COLORS, formatCurrency, formatShortDate } from '../utils/format';

interface TransactionsPageProps {
  transactions: Transaction[];
  loading: boolean;
  currency: CurrencyCode;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onAddTransaction: (type: 'income' | 'expense') => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction) => void;
  onExportCsv: () => Promise<void>;
}

export const TransactionsPage: React.FC<TransactionsPageProps> = ({
  transactions,
  loading,
  currency,
  searchQuery,
  onSearchChange,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onExportCsv,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      if (q) {
        const match =
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (startDate && t.transactionDate < startDate) return false;
      if (endDate && t.transactionDate > endDate) return false;
      return true;
    });
  }, [transactions, searchQuery, categoryFilter, typeFilter, startDate, endDate]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filtered) {
      if (t.type === 'income') income += t.amount;
      else expense += t.amount;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#F5F7FA]">Transactions</h1>
          <p className="text-xs text-[#A9B7C7]">
            Search, filter, edit, or export your complete income and expense ledger.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void onExportCsv()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#192A3E] hover:bg-[#1F334B] border border-[#293B50] text-xs font-medium text-[#F5F7FA]"
          >
            <Download className="w-3.5 h-3.5 text-[#65A9FF]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => onAddTransaction('income')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#192A3E] hover:bg-[#1F334B] border border-[#21C58E]/40 text-xs font-medium text-[#21C58E]"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Income
          </button>
          <button
            type="button"
            onClick={() => onAddTransaction('expense')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#21C58E] hover:bg-[#1bb07e] text-[#091522] text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#73859B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search title, notes..."
            className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] pl-9 pr-3 py-2 text-xs text-[#F5F7FA] placeholder-[#73859B] focus:outline-none focus:border-[#21C58E]"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl bg-[#101B2D] border border-[#293B50] px-3 py-2 text-xs text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
        >
          <option value="All">All Categories</option>
          {TRANSACTION_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | 'income' | 'expense')}
          className="rounded-xl bg-[#101B2D] border border-[#293B50] px-3 py-2 text-xs text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
        >
          <option value="all">All Types</option>
          <option value="expense">Expenses Only</option>
          <option value="income">Income Only</option>
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          aria-label="Filter start date"
          className="rounded-xl bg-[#101B2D] border border-[#293B50] px-3 py-2 text-xs text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
        />

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="Filter end date"
            className="flex-1 rounded-xl bg-[#101B2D] border border-[#293B50] px-3 py-2 text-xs text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
          />
          {(categoryFilter !== 'All' || typeFilter !== 'all' || startDate || endDate || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('All');
                setTypeFilter('all');
                setStartDate('');
                setEndDate('');
                onSearchChange('');
              }}
              className="px-2.5 py-2 rounded-xl bg-[#101B2D] border border-[#293B50] text-[11px] text-[#A9B7C7] hover:text-[#F5F7FA]"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Filtered Summary Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-[#142236] border border-[#293B50] p-3.5">
          <span className="text-[11px] text-[#A9B7C7]">Filtered Income</span>
          <p className="text-sm sm:text-base font-bold text-[#21C58E] tabular-nums mt-0.5">
            {formatCurrency(totals.income, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-[#142236] border border-[#293B50] p-3.5">
          <span className="text-[11px] text-[#A9B7C7]">Filtered Expenses</span>
          <p className="text-sm sm:text-base font-bold text-[#F87171] tabular-nums mt-0.5">
            {formatCurrency(totals.expense, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-[#142236] border border-[#293B50] p-3.5">
          <span className="text-[11px] text-[#A9B7C7]">Net Total ({filtered.length})</span>
          <p className="text-sm sm:text-base font-bold text-[#F5F7FA] tabular-nums mt-0.5">
            {formatCurrency(totals.net, currency)}
          </p>
        </div>
      </div>

      {/* Desktop Table & Mobile Cards */}
      {loading ? (
        <div className="h-64 rounded-2xl bg-[#192A3E] animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-12 text-center">
          <Filter className="w-8 h-8 text-[#73859B] mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-[#F5F7FA]">No matching transactions</h3>
          <p className="text-xs text-[#A9B7C7] mt-1">
            Try adjusting your filters or record a new transaction.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block rounded-2xl bg-[#192A3E] border border-[#293B50] overflow-hidden shadow-card">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#293B50] bg-[#142236]/70 text-[11px] uppercase tracking-wider text-[#A9B7C7]">
                  <th className="py-3 px-4 font-semibold">Transaction</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Method</th>
                  <th className="py-3 px-4 font-semibold text-right">Amount</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#293B50] text-xs">
                {filtered.map((tx) => (
                  <motion.tr
                    key={tx.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="hover:bg-[#1F334B]/50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#F5F7FA]">{tx.title}</div>
                      {(tx.description || tx.notes) && (
                        <div className="text-[11px] text-[#A9B7C7] truncate max-w-xs">
                          {tx.description || tx.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#101B2D] border border-[#293B50]"
                        style={{ color: CATEGORY_COLORS[tx.category] || '#F5F7FA' }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: CATEGORY_COLORS[tx.category] || '#65A9FF' }}
                        />
                        {tx.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#A9B7C7]">{formatShortDate(tx.transactionDate)}</td>
                    <td className="py-3 px-4 text-[#A9B7C7]">{tx.paymentMethod}</td>
                    <td
                      className={`py-3 px-4 text-right font-semibold tabular-nums ${
                        tx.type === 'income' ? 'text-[#21C58E]' : 'text-[#F87171]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="p-1.5 rounded-lg text-[#A9B7C7] hover:text-[#65A9FF] hover:bg-[#101B2D]"
                          aria-label={`Edit ${tx.title}`}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx)}
                          className="p-1.5 rounded-lg text-[#A9B7C7] hover:text-[#F87171] hover:bg-[#101B2D]"
                          aria-label={`Delete ${tx.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Transaction Cards */}
          <div className="md:hidden space-y-2.5">
            {filtered.map((tx) => (
              <div
                key={tx.id}
                className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F5F7FA] truncate">{tx.title}</p>
                  <p className="text-[11px] text-[#A9B7C7] mt-0.5">
                    {tx.category} · {formatShortDate(tx.transactionDate)} · {tx.paymentMethod}
                  </p>
                  {tx.description && (
                    <p className="text-[11px] text-[#73859B] truncate mt-1">{tx.description}</p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      tx.type === 'income' ? 'text-[#21C58E]' : 'text-[#F87171]'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(tx.amount, currency)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="p-1.5 rounded-lg bg-[#101B2D] text-[#A9B7C7]"
                      aria-label={`Edit ${tx.title}`}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx)}
                      className="p-1.5 rounded-lg bg-[#101B2D] text-[#F87171]"
                      aria-label={`Delete ${tx.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
