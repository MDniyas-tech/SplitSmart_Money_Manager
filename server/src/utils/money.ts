import {
  AppError,
  ExpenseSplit,
  GroupExpense,
  GroupMember,
  MemberBalance,
  Settlement,
  SimplifiedTransfer,
} from '../types/domain.js';

/**
 * Converts a decimal currency amount into exact integer paise (1 INR = 100 paise).
 * Rejects NaN, Infinity, or values with > 2 decimal places beyond tiny float epsilon.
 */
export function toPaise(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new AppError('Amount must be a finite number.', 400, 'INVALID_AMOUNT');
  }
  const scaled = amount * 100;
  const rounded = Math.round(scaled);
  if (Math.abs(scaled - rounded) > 1e-4) {
    throw new AppError('Amount cannot have more than 2 decimal places.', 400, 'INVALID_PRECISION');
  }
  return rounded;
}

/**
 * Converts integer paise back to a clean 2-decimal currency number.
 */
export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

export interface ComputedSplitResult {
  memberId: string;
  sharePaise: number;
  shareAmount: number;
  percentage: number | null;
}

/**
 * Splits totalPaise equally across participantIds without losing or creating a single paisa.
 * Remainder paise are distributed +1 paisa each in deterministic order.
 */
export function computeEqualSplit(
  totalAmount: number,
  participantMemberIds: string[]
): ComputedSplitResult[] {
  if (participantMemberIds.length === 0) {
    throw new AppError('At least one participant is required for splitting.', 400, 'NO_PARTICIPANTS');
  }
  const uniqueIds = Array.from(new Set(participantMemberIds));
  if (uniqueIds.length !== participantMemberIds.length) {
    throw new AppError('Duplicate participants are not allowed in a split.', 400, 'DUPLICATE_PARTICIPANTS');
  }

  const totalPaise = toPaise(totalAmount);
  if (totalPaise <= 0) {
    throw new AppError('Total amount must be greater than zero.', 400, 'INVALID_AMOUNT');
  }

  const count = uniqueIds.length;
  const baseShare = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;

  return uniqueIds.map((memberId, index) => {
    const sharePaise = baseShare + (index < remainder ? 1 : 0);
    return {
      memberId,
      sharePaise,
      shareAmount: fromPaise(sharePaise),
      percentage: Number(((sharePaise / totalPaise) * 100).toFixed(2)),
    };
  });
}

/**
 * Splits totalAmount by custom amounts, verifying exact sum down to the paisa.
 */
export function computeCustomSplit(
  totalAmount: number,
  entries: Array<{ memberId: string; amount: number }>
): ComputedSplitResult[] {
  if (entries.length === 0) {
    throw new AppError('At least one split entry is required.', 400, 'NO_PARTICIPANTS');
  }

  const seen = new Set<string>();
  const totalPaise = toPaise(totalAmount);
  if (totalPaise <= 0) {
    throw new AppError('Total amount must be greater than zero.', 400, 'INVALID_AMOUNT');
  }

  let sumPaise = 0;
  const results: ComputedSplitResult[] = entries.map((entry) => {
    if (seen.has(entry.memberId)) {
      throw new AppError('Duplicate participant in custom split.', 400, 'DUPLICATE_PARTICIPANTS');
    }
    seen.add(entry.memberId);

    const sharePaise = toPaise(entry.amount);
    if (sharePaise < 0) {
      throw new AppError('Custom split share cannot be negative.', 400, 'NEGATIVE_SPLIT');
    }
    sumPaise += sharePaise;
    return {
      memberId: entry.memberId,
      sharePaise,
      shareAmount: fromPaise(sharePaise),
      percentage: Number(((sharePaise / totalPaise) * 100).toFixed(2)),
    };
  });

  if (sumPaise !== totalPaise) {
    throw new AppError(
      `Custom split total (${fromPaise(sumPaise).toFixed(2)}) must equal expense total (${fromPaise(totalPaise).toFixed(2)}).`,
      400,
      'SPLIT_SUM_MISMATCH'
    );
  }

  return results;
}

/**
 * Splits totalAmount by percentages using Largest Remainder (Hamilton) allocation
 * in integer paise so the allocated shares always sum exactly to totalPaise.
 */
export function computePercentageSplit(
  totalAmount: number,
  entries: Array<{ memberId: string; percentage: number }>
): ComputedSplitResult[] {
  if (entries.length === 0) {
    throw new AppError('At least one split entry is required.', 400, 'NO_PARTICIPANTS');
  }

  const seen = new Set<string>();
  const totalPaise = toPaise(totalAmount);
  if (totalPaise <= 0) {
    throw new AppError('Total amount must be greater than zero.', 400, 'INVALID_AMOUNT');
  }

  let totalBps = 0;
  const parsed = entries.map((entry, idx) => {
    if (seen.has(entry.memberId)) {
      throw new AppError('Duplicate participant in percentage split.', 400, 'DUPLICATE_PARTICIPANTS');
    }
    seen.add(entry.memberId);

    if (!Number.isFinite(entry.percentage) || entry.percentage < 0) {
      throw new AppError('Percentages must be non-negative finite numbers.', 400, 'INVALID_PERCENTAGE');
    }
    // Convert percentage to basis points (100% = 10000 bps)
    const bps = Math.round(entry.percentage * 100);
    totalBps += bps;
    const exactShare = (totalPaise * bps) / 10000;
    const floorShare = Math.floor(exactShare);
    return {
      memberId: entry.memberId,
      percentage: Number((bps / 100).toFixed(2)),
      floorShare,
      fraction: exactShare - floorShare,
      originalIndex: idx,
    };
  });

  if (totalBps !== 10000) {
    throw new AppError(
      `Split percentages must sum to 100% (currently ${(totalBps / 100).toFixed(2)}%).`,
      400,
      'PERCENTAGE_SUM_MISMATCH'
    );
  }

  const allocated = parsed.reduce((acc, p) => acc + p.floorShare, 0);
  const remainingPaise = totalPaise - allocated;

  const byFractionDesc = [...parsed].sort((a, b) => {
    if (b.fraction !== a.fraction) return b.fraction - a.fraction;
    return a.originalIndex - b.originalIndex;
  });

  const extraPaiseMap = new Map<string, number>();
  for (let i = 0; i < remainingPaise; i++) {
    const target = byFractionDesc[i];
    extraPaiseMap.set(target.memberId, (extraPaiseMap.get(target.memberId) ?? 0) + 1);
  }

  return parsed.map((p) => {
    const sharePaise = p.floorShare + (extraPaiseMap.get(p.memberId) ?? 0);
    return {
      memberId: p.memberId,
      sharePaise,
      shareAmount: fromPaise(sharePaise),
      percentage: p.percentage,
    };
  });
}

/**
 * Computes exact per-member balances in paise and returns currency values.
 * Invariant: sum of all netBalancePaise across members equals 0.
 */
export function computeGroupBalances(
  members: GroupMember[],
  expenses: GroupExpense[],
  splits: ExpenseSplit[],
  settlements: Settlement[]
): MemberBalance[] {
  const paidMap = new Map<string, number>();
  const shareMap = new Map<string, number>();
  const settledPaidMap = new Map<string, number>();
  const settledRecvMap = new Map<string, number>();

  for (const m of members) {
    paidMap.set(m.id, 0);
    shareMap.set(m.id, 0);
    settledPaidMap.set(m.id, 0);
    settledRecvMap.set(m.id, 0);
  }

  for (const exp of expenses) {
    const expPaise = toPaise(exp.totalAmount);
    paidMap.set(exp.paidByMemberId, (paidMap.get(exp.paidByMemberId) ?? 0) + expPaise);
  }

  for (const split of splits) {
    const sharePaise = toPaise(split.shareAmount);
    shareMap.set(split.memberId, (shareMap.get(split.memberId) ?? 0) + sharePaise);
  }

  for (const s of settlements) {
    if (s.status !== 'completed') continue;
    const sPaise = toPaise(s.amount);
    settledPaidMap.set(s.payerMemberId, (settledPaidMap.get(s.payerMemberId) ?? 0) + sPaise);
    settledRecvMap.set(s.receiverMemberId, (settledRecvMap.get(s.receiverMemberId) ?? 0) + sPaise);
  }

  return members.map((m) => {
    const totalPaidPaise = paidMap.get(m.id) ?? 0;
    const totalSharePaise = shareMap.get(m.id) ?? 0;
    const settledPaidPaise = settledPaidMap.get(m.id) ?? 0;
    const settledRecvPaise = settledRecvMap.get(m.id) ?? 0;
    const netPaise = totalPaidPaise - totalSharePaise + settledPaidPaise - settledRecvPaise;

    return {
      memberId: m.id,
      name: m.name,
      totalPaid: fromPaise(totalPaidPaise),
      totalShare: fromPaise(totalSharePaise),
      settlementsPaid: fromPaise(settledPaidPaise),
      settlementsReceived: fromPaise(settledRecvPaise),
      netBalance: fromPaise(netPaise),
    };
  });
}

/**
 * Minimizes the number of transfers required to settle all group balances.
 * Step 1: Match exact opposing pairs (e.g., -500 and +500) to avoid split transfers.
 * Step 2: Greedy two-pointer settlement between largest debtor and largest creditor.
 */
export function simplifySettlements(balances: MemberBalance[]): SimplifiedTransfer[] {
  const creditors: Array<{ memberId: string; name: string; paise: number }> = [];
  const debtors: Array<{ memberId: string; name: string; paise: number }> = [];

  for (const b of balances) {
    const netPaise = toPaise(b.netBalance);
    if (netPaise > 0) {
      creditors.push({ memberId: b.memberId, name: b.name, paise: netPaise });
    } else if (netPaise < 0) {
      debtors.push({ memberId: b.memberId, name: b.name, paise: Math.abs(netPaise) });
    }
  }

  const transfers: SimplifiedTransfer[] = [];

  // Exact opposing pair pass
  for (let i = 0; i < debtors.length; i++) {
    if (debtors[i].paise === 0) continue;
    const matchIdx = creditors.findIndex((c) => c.paise === debtors[i].paise && c.paise > 0);
    if (matchIdx !== -1) {
      transfers.push({
        fromMemberId: debtors[i].memberId,
        fromName: debtors[i].name,
        toMemberId: creditors[matchIdx].memberId,
        toName: creditors[matchIdx].name,
        amount: fromPaise(debtors[i].paise),
      });
      debtors[i].paise = 0;
      creditors[matchIdx].paise = 0;
    }
  }

  const remDebtors = debtors.filter((d) => d.paise > 0).sort((a, b) => b.paise - a.paise);
  const remCreditors = creditors.filter((c) => c.paise > 0).sort((a, b) => b.paise - a.paise);

  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < remDebtors.length && cIdx < remCreditors.length) {
    const debtor = remDebtors[dIdx];
    const creditor = remCreditors[cIdx];
    const transferPaise = Math.min(debtor.paise, creditor.paise);

    if (transferPaise > 0) {
      transfers.push({
        fromMemberId: debtor.memberId,
        fromName: debtor.name,
        toMemberId: creditor.memberId,
        toName: creditor.name,
        amount: fromPaise(transferPaise),
      });
    }

    debtor.paise -= transferPaise;
    creditor.paise -= transferPaise;

    if (debtor.paise === 0) dIdx++;
    if (creditor.paise === 0) cIdx++;
  }

  return transfers;
}
