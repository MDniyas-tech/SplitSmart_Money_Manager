import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import {
  PAYMENT_METHODS,
  PaymentMethod,
  Transaction,
  TRANSACTION_CATEGORIES,
  TransactionCategory,
} from '../types';

interface TransactionModalProps {
  open: boolean;
  initialData?: Transaction | null;
  defaultType?: 'income' | 'expense';
  onClose: () => void;
  onSave: (payload: {
    title: string;
    amount: number;
    category: TransactionCategory;
    type: 'income' | 'expense';
    paymentMethod: PaymentMethod;
    transactionDate: string;
    description: string;
    notes: string;
    isRecurring: boolean;
  }) => Promise<void>;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  open,
  initialData,
  defaultType = 'expense',
  onClose,
  onSave,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);

  const [type, setType] = useState<'income' | 'expense'>(defaultType);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<TransactionCategory>('Food');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [transactionDate, setTransactionDate] = useState(todayIso);
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialData) {
      setType(initialData.type);
      setTitle(initialData.title);
      setAmount(String(initialData.amount));
      setCategory(initialData.category);
      setPaymentMethod(initialData.paymentMethod);
      setTransactionDate(initialData.transactionDate);
      setDescription(initialData.description);
      setNotes(initialData.notes);
      setIsRecurring(initialData.isRecurring);
    } else {
      setType(defaultType);
      setTitle('');
      setAmount('');
      setCategory(defaultType === 'income' ? 'Salary' : 'Food');
      setPaymentMethod(defaultType === 'income' ? 'Bank Transfer' : 'UPI');
      setTransactionDate(todayIso);
      setDescription('');
      setNotes('');
      setIsRecurring(false);
    }
  }, [open, initialData, defaultType, todayIso]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(amount);
    if (!title.trim()) {
      setError('Please enter a transaction title.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }
    if (Math.abs(parsedAmount * 100 - Math.round(parsedAmount * 100)) > 1e-4) {
      setError('Amount can have at most 2 decimal places.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
      setError('Please enter a valid date.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        amount: Math.round(parsedAmount * 100) / 100,
        category,
        type,
        paymentMethod,
        transactionDate,
        description: description.trim(),
        notes: notes.trim(),
        isRecurring,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-lg rounded-2xl bg-[#142236] border border-[#293B50] shadow-card p-6 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-lg font-semibold text-[#F5F7FA]">
                  {initialData ? 'Edit Transaction' : 'Add Transaction'}
                </h3>
                <p className="text-xs text-[#A9B7C7]">
                  Dashboard totals and budgets recalculate immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#A9B7C7] hover:text-[#F5F7FA] hover:bg-[#192A3E]"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl bg-[#F87171]/10 border border-[#F87171]/40 px-3.5 py-2.5 text-xs text-[#F87171]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Type toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#101B2D] border border-[#293B50]">
                <button
                  type="button"
                  onClick={() => {
                    setType('expense');
                    if (category === 'Salary' || category === 'Freelance') setCategory('Food');
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                    type === 'expense'
                      ? 'bg-[#F87171]/20 text-[#F87171] border border-[#F87171]/40'
                      : 'text-[#A9B7C7] hover:text-[#F5F7FA]'
                  }`}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setType('income');
                    if (category === 'Food') setCategory('Salary');
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                    type === 'income'
                      ? 'bg-[#21C58E]/20 text-[#21C58E] border border-[#21C58E]/40'
                      : 'text-[#A9B7C7] hover:text-[#F5F7FA]'
                  }`}
                >
                  Income
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#A9B7C7] mb-1.5">Title *</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={type === 'income' ? 'e.g., Monthly Salary' : 'e.g., Groceries'}
                    required
                    className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2.5 text-sm text-[#F5F7FA] placeholder-[#73859B] focus:outline-none focus:border-[#21C58E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#A9B7C7] mb-1.5">Amount *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    required
                    className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2.5 text-sm text-[#F5F7FA] placeholder-[#73859B] focus:outline-none focus:border-[#21C58E] tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#A9B7C7] mb-1.5">Date *</label>
                  <input
                    type="date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    required
                    className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2.5 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#A9B7C7] mb-1.5">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                    className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2.5 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
                  >
                    {TRANSACTION_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#A9B7C7] mb-1.5">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2.5 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A9B7C7] mb-1.5">Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief summary of the transaction"
                  className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2.5 text-sm text-[#F5F7FA] placeholder-[#73859B] focus:outline-none focus:border-[#21C58E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A9B7C7] mb-1.5">Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any extra context..."
                  className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2 text-sm text-[#F5F7FA] placeholder-[#73859B] focus:outline-none focus:border-[#21C58E]"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[#A9B7C7] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="rounded border-[#293B50] bg-[#101B2D] text-[#21C58E] focus:ring-[#21C58E]"
                />
                Mark as recurring monthly payment / income
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-[#293B50] text-xs font-medium text-[#A9B7C7] hover:text-[#F5F7FA] hover:bg-[#192A3E]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#21C58E] hover:bg-[#1bb07e] text-[#091522] text-xs font-semibold transition-colors disabled:opacity-60"
                >
                  {saving ? 'Saving...' : initialData ? 'Save Changes' : 'Add Transaction'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
