import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Plus,
  Receipt,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { CurrencyCode, GroupDetails } from '../types';
import { formatCurrency, formatCurrencyPrecise, formatShortDate } from '../utils/format';

interface SplitExpensesPageProps {
  groups: GroupDetails[];
  loading: boolean;
  currency: CurrencyCode;
  selectedGroupId: string | null;
  onSelectGroup: (id: string) => void;
  onOpenGroupsTab: () => void;
  onCreateGroupExpense: (
    groupId: string,
    payload: {
      title: string;
      totalAmount: number;
      paidByMemberId: string;
      splitType: 'equal' | 'custom' | 'percentage';
      expenseDate: string;
      notes: string;
      participantMemberIds?: string[];
      customSplits?: Array<{ memberId: string; amount: number }>;
      percentageSplits?: Array<{ memberId: string; percentage: number }>;
    }
  ) => Promise<void>;
  onDeleteGroupExpense: (groupId: string, expenseId: string, title: string) => void;
  onRecordSettlement: (
    groupId: string,
    payload: { payerMemberId: string; receiverMemberId: string; amount: number; notes?: string }
  ) => Promise<void>;
}

export const SplitExpensesPage: React.FC<SplitExpensesPageProps> = ({
  groups,
  loading,
  currency,
  selectedGroupId,
  onSelectGroup,
  onOpenGroupsTab,
  onCreateGroupExpense,
  onDeleteGroupExpense,
  onRecordSettlement,
}) => {
  const activeGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) ?? groups[0] ?? null,
    [groups, selectedGroupId]
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const [title, setTitle] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [paidByMemberId, setPaidByMemberId] = useState('');
  const [splitType, setSplitType] = useState<'equal' | 'custom' | 'percentage'>('equal');
  const [expenseDate, setExpenseDate] = useState(todayIso);
  const [notes, setNotes] = useState('');
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [percentValues, setPercentValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Manual settlement form
  const [settlePayer, setSettlePayer] = useState('');
  const [settleReceiver, setSettleReceiver] = useState('');
  const [settleAmount, setSettleAmount] = useState('');
  const [settling, setSettling] = useState(false);

  useEffect(() => {
    if (!activeGroup) return;
    const memberIds = activeGroup.members.map((m) => m.id);
    setPaidByMemberId(memberIds[0] ?? '');
    setSelectedParticipants(memberIds);

    const equalPct = memberIds.length > 0 ? (100 / memberIds.length).toFixed(2) : '0';
    const nextCustom: Record<string, string> = {};
    const nextPct: Record<string, string> = {};
    memberIds.forEach((id, idx) => {
      nextCustom[id] = '';
      if (idx === memberIds.length - 1 && memberIds.length > 0) {
        const prevSum = Number(equalPct) * (memberIds.length - 1);
        nextPct[id] = (100 - prevSum).toFixed(2);
      } else {
        nextPct[id] = equalPct;
      }
    });
    setCustomValues(nextCustom);
    setPercentValues(nextPct);

    if (activeGroup.members.length >= 2) {
      setSettlePayer(activeGroup.members[1].id);
      setSettleReceiver(activeGroup.members[0].id);
    }
  }, [activeGroup?.id, activeGroup?.members.length]);

  const toggleParticipant = (memberId: string) => {
    setSelectedParticipants((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  // Exact paise preview for equal split
  const equalPreview = useMemo(() => {
    const amt = Number(totalAmount);
    if (!Number.isFinite(amt) || amt <= 0 || selectedParticipants.length === 0) return [];
    const totalPaise = Math.round(amt * 100);
    const count = selectedParticipants.length;
    const base = Math.floor(totalPaise / count);
    const rem = totalPaise % count;
    return selectedParticipants.map((id, idx) => ({
      memberId: id,
      name: activeGroup?.members.find((m) => m.id === id)?.name ?? 'Member',
      share: (base + (idx < rem ? 1 : 0)) / 100,
    }));
  }, [totalAmount, selectedParticipants, activeGroup]);

  const customSum = useMemo(() => {
    return Object.entries(customValues)
      .filter(([id]) => selectedParticipants.includes(id))
      .reduce((sum, [, val]) => sum + (Number(val) || 0), 0);
  }, [customValues, selectedParticipants]);

  const percentageSum = useMemo(() => {
    return Object.entries(percentValues)
      .filter(([id]) => selectedParticipants.includes(id))
      .reduce((sum, [, val]) => sum + (Number(val) || 0), 0);
  }, [percentValues, selectedParticipants]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup) return;
    setFormError(null);

    const amt = Number(totalAmount);
    if (!title.trim()) {
      setFormError('Please enter an expense title.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError('Expense amount must be greater than zero.');
      return;
    }
    if (selectedParticipants.length === 0) {
      setFormError('Select at least one participant to split with.');
      return;
    }

    const totalPaise = Math.round(amt * 100);
    let payload: Parameters<typeof onCreateGroupExpense>[1] = {
      title: title.trim(),
      totalAmount: totalPaise / 100,
      paidByMemberId,
      splitType,
      expenseDate,
      notes: notes.trim(),
    };

    if (splitType === 'equal') {
      payload.participantMemberIds = selectedParticipants;
    } else if (splitType === 'custom') {
      const entries = selectedParticipants.map((id) => ({
        memberId: id,
        amount: Math.round((Number(customValues[id]) || 0) * 100) / 100,
      }));
      const sumPaise = entries.reduce((s, item) => s + Math.round(item.amount * 100), 0);
      if (sumPaise !== totalPaise) {
        setFormError(
          `Custom split amounts (${(sumPaise / 100).toFixed(2)}) must equal ${(totalPaise / 100).toFixed(2)}.`
        );
        return;
      }
      payload.customSplits = entries;
    } else {
      const entries = selectedParticipants.map((id) => ({
        memberId: id,
        percentage: Number(percentValues[id]) || 0,
      }));
      const bpsSum = entries.reduce((s, item) => s + Math.round(item.percentage * 100), 0);
      if (bpsSum !== 10000) {
        setFormError(`Percentages must sum to 100% (currently ${(bpsSum / 100).toFixed(2)}%).`);
        return;
      }
      payload.percentageSplits = entries;
    }

    setSubmitting(true);
    try {
      await onCreateGroupExpense(activeGroup.id, payload);
      setTitle('');
      setTotalAmount('');
      setNotes('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to add group expense.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickSettle = async (
    payerMemberId: string,
    receiverMemberId: string,
    amount: number
  ) => {
    if (!activeGroup) return;
    setSettling(true);
    try {
      await onRecordSettlement(activeGroup.id, {
        payerMemberId,
        receiverMemberId,
        amount,
        notes: 'Settled via Split Smart',
      });
    } finally {
      setSettling(false);
    }
  };

  const handleManualSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup) return;
    const amt = Number(settleAmount);
    if (!Number.isFinite(amt) || amt <= 0 || settlePayer === settleReceiver) return;
    await handleQuickSettle(settlePayer, settleReceiver, Math.round(amt * 100) / 100);
    setSettleAmount('');
  };

  if (loading) {
    return <div className="h-96 rounded-2xl bg-[#192A3E] animate-pulse" />;
  }

  if (groups.length === 0 || !activeGroup) {
    return (
      <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-12 text-center space-y-3">
        <Users className="w-10 h-10 text-[#65A9FF] mx-auto" />
        <h2 className="text-lg font-semibold text-[#F5F7FA]">Create a group to start splitting</h2>
        <p className="text-xs text-[#A9B7C7] max-w-md mx-auto">
          Add friends, roommates, or travel companions and Split Smart will compute exact shares down to the paisa.
        </p>
        <button
          type="button"
          onClick={onOpenGroupsTab}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#21C58E] text-[#091522] text-xs font-semibold"
        >
          <UserPlus className="w-4 h-4" />
          Go to Groups
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Group Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#F5F7FA]">Split Expenses</h1>
          <p className="text-xs text-[#A9B7C7]">
            Exact paise-level splits (Equal, Custom, Percentage) with minimum-transfer settlements.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={activeGroup.id}
            onChange={(e) => onSelectGroup(e.target.value)}
            aria-label="Select active group"
            className="rounded-xl bg-[#192A3E] border border-[#293B50] px-3.5 py-2 text-xs font-semibold text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.members.length} members)
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onOpenGroupsTab}
            className="px-3 py-2 rounded-xl bg-[#142236] hover:bg-[#192A3E] border border-[#293B50] text-xs font-medium text-[#65A9FF]"
          >
            Manage Groups
          </button>
        </div>
      </div>

      {/* Group KPI Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-4">
          <span className="text-xs text-[#A9B7C7]">Total Group Spend</span>
          <p className="text-2xl font-bold text-[#F5F7FA] tabular-nums mt-1">
            {formatCurrency(activeGroup.totalGroupSpend, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-4">
          <span className="text-xs text-[#A9B7C7]">Remaining Group Balance</span>
          <p className="text-2xl font-bold text-[#FBBF24] tabular-nums mt-1">
            {formatCurrency(activeGroup.outstandingTotal, currency)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-4">
          <span className="text-xs text-[#A9B7C7]">Minimum Transfers Needed</span>
          <p className="text-2xl font-bold text-[#21C58E] tabular-nums mt-1">
            {activeGroup.simplifiedTransfers.length}
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Add Group Expense Form */}
        <div className="lg:col-span-6 rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
          <h2 className="text-sm font-semibold text-[#F5F7FA] mb-4 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#21C58E]" />
            Add Split Expense to {activeGroup.name}
          </h2>

          {formError && (
            <div className="mb-4 rounded-xl bg-[#F87171]/10 border border-[#F87171]/40 px-3.5 py-2.5 text-xs text-[#F87171]">
              {formError}
            </div>
          )}

          <form onSubmit={handleAddExpense} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#A9B7C7] mb-1">Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Dinner"
                  required
                  className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#A9B7C7] mb-1">
                  Total Amount *
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  placeholder="2000"
                  required
                  className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2 text-sm text-[#F5F7FA] tabular-nums focus:outline-none focus:border-[#21C58E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A9B7C7] mb-1">Paid By</label>
                <select
                  value={paidByMemberId}
                  onChange={(e) => setPaidByMemberId(e.target.value)}
                  className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
                >
                  {activeGroup.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A9B7C7] mb-1">Date</label>
                <input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  required
                  className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
                />
              </div>
            </div>

            {/* Split Type Selector */}
            <div>
              <label className="block text-xs font-medium text-[#A9B7C7] mb-1.5">Split Method</label>
              <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-[#101B2D] border border-[#293B50]">
                {(['equal', 'custom', 'percentage'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSplitType(mode)}
                    className={`py-2 rounded-lg text-xs font-semibold capitalize transition-colors ${
                      splitType === mode
                        ? 'bg-[#192A3E] text-[#21C58E] border border-[#21C58E]/40'
                        : 'text-[#A9B7C7] hover:text-[#F5F7FA]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Participants & Per-Member Inputs */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#A9B7C7] font-medium">
                  Participants ({selectedParticipants.length}/{activeGroup.members.length})
                </span>
                {splitType === 'custom' && (
                  <span className="text-[#A9B7C7] tabular-nums">
                    Assigned: {formatCurrencyPrecise(customSum, currency)} /{' '}
                    {formatCurrencyPrecise(Number(totalAmount) || 0, currency)}
                  </span>
                )}
                {splitType === 'percentage' && (
                  <span
                    className={`tabular-nums font-medium ${
                      Math.round(percentageSum * 100) === 10000 ? 'text-[#21C58E]' : 'text-[#FBBF24]'
                    }`}
                  >
                    Total: {percentageSum.toFixed(2)}% / 100%
                  </span>
                )}
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {activeGroup.members.map((m) => {
                  const checked = selectedParticipants.includes(m.id);
                  const previewItem = equalPreview.find((p) => p.memberId === m.id);
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#101B2D] border border-[#293B50] px-3 py-2"
                    >
                      <label className="flex items-center gap-2.5 text-xs font-medium text-[#F5F7FA] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleParticipant(m.id)}
                          className="rounded border-[#293B50] bg-[#142236] text-[#21C58E]"
                        />
                        {m.name}
                      </label>

                      {checked && splitType === 'equal' && (
                        <span className="text-xs font-semibold text-[#21C58E] tabular-nums">
                          {previewItem ? formatCurrencyPrecise(previewItem.share, currency) : '—'}
                        </span>
                      )}

                      {checked && splitType === 'custom' && (
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={customValues[m.id] ?? ''}
                          onChange={(e) =>
                            setCustomValues((prev) => ({ ...prev, [m.id]: e.target.value }))
                          }
                          placeholder="0.00"
                          className="w-28 rounded-lg bg-[#192A3E] border border-[#293B50] px-2.5 py-1 text-xs text-right text-[#F5F7FA] tabular-nums"
                        />
                      )}

                      {checked && splitType === 'percentage' && (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={percentValues[m.id] ?? ''}
                            onChange={(e) =>
                              setPercentValues((prev) => ({ ...prev, [m.id]: e.target.value }))
                            }
                            className="w-20 rounded-lg bg-[#192A3E] border border-[#293B50] px-2 py-1 text-xs text-right text-[#F5F7FA] tabular-nums"
                          />
                          <span className="text-xs text-[#A9B7C7]">%</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes..."
              className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2 text-xs text-[#F5F7FA] placeholder-[#73859B] focus:outline-none focus:border-[#21C58E]"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#21C58E] hover:bg-[#1bb07e] text-[#091522] text-xs font-semibold transition-colors disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              {submitting ? 'Calculating & Saving...' : 'Add & Split Expense'}
            </button>
          </form>
        </div>

        {/* Right: Member Balances & Simplified Settlements */}
        <div className="lg:col-span-6 space-y-6">
          {/* Simplified Settlements */}
          <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
            <h2 className="text-sm font-semibold text-[#F5F7FA] mb-1">
              Simplified Settlement Plan
            </h2>
            <p className="text-xs text-[#A9B7C7] mb-4">
              Minimum transfers required to settle everyone in {activeGroup.name}.
            </p>

            {activeGroup.simplifiedTransfers.length === 0 ? (
              <div className="rounded-xl bg-[#21C58E]/10 border border-[#21C58E]/30 p-4 flex items-center gap-3 text-xs text-[#21C58E]">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>All group balances are settled! Zero pending transfers.</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeGroup.simplifiedTransfers.map((t, idx) => (
                  <motion.div
                    key={`${t.fromMemberId}-${t.toMemberId}-${idx}`}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-3"
                  >
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#F87171]">{t.fromName}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#73859B]" />
                      <span className="font-semibold text-[#21C58E]">{t.toName}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-[#F5F7FA] tabular-nums">
                        {formatCurrencyPrecise(t.amount, currency)}
                      </span>
                      <button
                        type="button"
                        disabled={settling}
                        onClick={() =>
                          void handleQuickSettle(t.fromMemberId, t.toMemberId, t.amount)
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#21C58E]/15 hover:bg-[#21C58E]/25 border border-[#21C58E]/40 text-[11px] font-semibold text-[#21C58E] transition-colors"
                      >
                        Mark Settled
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          {/* Net Member Balances */}
          <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
            <h2 className="text-sm font-semibold text-[#F5F7FA] mb-3">Member Net Balances</h2>
            <div className="space-y-2">
              {activeGroup.balances.map((b) => (
                <div
                  key={b.memberId}
                  className="flex items-center justify-between rounded-xl bg-[#101B2D]/70 border border-[#293B50] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#F5F7FA]">{b.name}</p>
                    <p className="text-[11px] text-[#A9B7C7] tabular-nums">
                      Paid {formatCurrency(b.totalPaid, currency)} · Share{' '}
                      {formatCurrency(b.totalShare, currency)}
                    </p>
                  </div>
                  <span
                    className={`font-bold tabular-nums ${
                      b.netBalance > 0
                        ? 'text-[#21C58E]'
                        : b.netBalance < 0
                        ? 'text-[#F87171]'
                        : 'text-[#A9B7C7]'
                    }`}
                  >
                    {b.netBalance > 0
                      ? `+${formatCurrencyPrecise(b.netBalance, currency)}`
                      : b.netBalance < 0
                      ? `-${formatCurrencyPrecise(Math.abs(b.netBalance), currency)}`
                      : 'Settled'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Record Custom Settlement */}
          {activeGroup.members.length >= 2 && (
            <form
              onSubmit={handleManualSettlement}
              className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 space-y-3"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A9B7C7]">
                Record Partial or Custom Settlement
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={settlePayer}
                  onChange={(e) => setSettlePayer(e.target.value)}
                  className="rounded-xl bg-[#101B2D] border border-[#293B50] px-3 py-2 text-xs text-[#F5F7FA]"
                >
                  {activeGroup.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      From: {m.name}
                    </option>
                  ))}
                </select>
                <select
                  value={settleReceiver}
                  onChange={(e) => setSettleReceiver(e.target.value)}
                  className="rounded-xl bg-[#101B2D] border border-[#293B50] px-3 py-2 text-xs text-[#F5F7FA]"
                >
                  {activeGroup.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      To: {m.name}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={settleAmount}
                    onChange={(e) => setSettleAmount(e.target.value)}
                    placeholder="Amount"
                    required
                    className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3 py-2 text-xs text-[#F5F7FA] tabular-nums"
                  />
                  <button
                    type="submit"
                    disabled={settling || settlePayer === settleReceiver}
                    className="px-3 py-2 rounded-xl bg-[#65A9FF] text-[#091522] text-xs font-semibold shrink-0 disabled:opacity-50"
                  >
                    Record
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Group Expense History & Settlement History */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
          <h2 className="text-sm font-semibold text-[#F5F7FA] mb-4">Group Expense History</h2>
          {activeGroup.expenses.length === 0 ? (
            <p className="text-xs text-[#A9B7C7] py-6 text-center">
              No group expenses recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {activeGroup.expenses.map((exp) => (
                <div
                  key={exp.id}
                  className="rounded-xl bg-[#101B2D]/70 border border-[#293B50] p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F5F7FA]">{exp.title}</h3>
                        <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-[#192A3E] border border-[#293B50] text-[#65A9FF]">
                          {exp.splitType}
                        </span>
                      </div>
                      <p className="text-xs text-[#A9B7C7] mt-0.5">
                        Paid by <strong className="text-[#F5F7FA]">{exp.paidByName}</strong> on{' '}
                        {formatShortDate(exp.expenseDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#F5F7FA] tabular-nums">
                        {formatCurrencyPrecise(exp.totalAmount, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteGroupExpense(activeGroup.id, exp.id, exp.title)}
                        className="p-1.5 rounded-lg text-[#A9B7C7] hover:text-[#F87171]"
                        aria-label={`Delete ${exp.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {exp.splits.map((s) => (
                      <span
                        key={s.id}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-[#192A3E] border border-[#293B50] text-[#A9B7C7] tabular-nums"
                      >
                        {s.memberName}: {formatCurrencyPrecise(s.shareAmount, currency)}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card">
          <h2 className="text-sm font-semibold text-[#F5F7FA] mb-4">Settlement Log</h2>
          {activeGroup.settlements.length === 0 ? (
            <p className="text-xs text-[#A9B7C7] py-6 text-center">No settlements recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {activeGroup.settlements.map((st) => (
                <div
                  key={st.id}
                  className="rounded-xl bg-[#101B2D]/70 border border-[#293B50] p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#F5F7FA]">
                      {st.payerName} → {st.receiverName}
                    </span>
                    <span className="font-bold text-[#21C58E] tabular-nums">
                      {formatCurrencyPrecise(st.amount, currency)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#A9B7C7] mt-1">
                    {formatShortDate(st.createdAt.slice(0, 10))} · {st.status}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
