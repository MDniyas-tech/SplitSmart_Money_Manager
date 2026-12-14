import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeCustomSplit,
  computeEqualSplit,
  computeGroupBalances,
  computePercentageSplit,
  fromPaise,
  simplifySettlements,
  toPaise,
} from '../src/utils/money.js';
import { GroupExpense, GroupMember, ExpenseSplit, Settlement } from '../src/types/domain.js';

test('equal split handles indivisible paise without rounding drift', () => {
  const splits = computeEqualSplit(100, ['m1', 'm2', 'm3']);
  assert.equal(splits.length, 3);
  const sumPaise = splits.reduce((acc, s) => acc + s.sharePaise, 0);
  assert.equal(sumPaise, 10000);
  assert.deepEqual(
    splits.map((s) => s.shareAmount),
    [33.34, 33.33, 33.33]
  );
});

test('percentage split allocates exact paise using largest remainder', () => {
  const splits = computePercentageSplit(100.01, [
    { memberId: 'a', percentage: 33.33 },
    { memberId: 'b', percentage: 33.33 },
    { memberId: 'c', percentage: 33.34 },
  ]);
  const sumPaise = splits.reduce((acc, s) => acc + s.sharePaise, 0);
  assert.equal(sumPaise, toPaise(100.01));
  assert.equal(fromPaise(sumPaise), 100.01);
});

test('custom split rejects mismatched sums', () => {
  assert.throws(
    () =>
      computeCustomSplit(500, [
        { memberId: 'a', amount: 200 },
        { memberId: 'b', amount: 299.99 },
      ]),
    /must equal expense total/
  );

  const valid = computeCustomSplit(500, [
    { memberId: 'a', amount: 300.5 },
    { memberId: 'b', amount: 199.5 },
  ]);
  assert.equal(valid.reduce((s, e) => s + e.sharePaise, 0), 50000);
});

test('4-person dinner split and settlement simplification calculates exact balances', () => {
  const members: GroupMember[] = [
    { id: 'niyas', groupId: 'g1', userId: 'u1', name: 'Niyas', email: null, createdAt: '' },
    { id: 'arun', groupId: 'g1', userId: null, name: 'Arun', email: null, createdAt: '' },
    { id: 'rahul', groupId: 'g1', userId: null, name: 'Rahul', email: null, createdAt: '' },
    { id: 'karthik', groupId: 'g1', userId: null, name: 'Karthik', email: null, createdAt: '' },
  ];

  const expenses: GroupExpense[] = [
    {
      id: 'e1',
      groupId: 'g1',
      paidByMemberId: 'niyas',
      title: 'Dinner',
      totalAmount: 2000,
      splitType: 'equal',
      expenseDate: '2026-12-10',
      notes: '',
      createdBy: 'u1',
      createdAt: '',
    },
  ];

  const splits: ExpenseSplit[] = [
    { id: 's1', expenseId: 'e1', memberId: 'niyas', userId: 'u1', shareAmount: 500, percentage: 25, settledAmount: 0 },
    { id: 's2', expenseId: 'e1', memberId: 'arun', userId: null, shareAmount: 500, percentage: 25, settledAmount: 0 },
    { id: 's3', expenseId: 'e1', memberId: 'rahul', userId: null, shareAmount: 500, percentage: 25, settledAmount: 0 },
    { id: 's4', expenseId: 'e1', memberId: 'karthik', userId: null, shareAmount: 500, percentage: 25, settledAmount: 0 },
  ];

  const balances = computeGroupBalances(members, expenses, splits, []);
  const niyasBal = balances.find((b) => b.memberId === 'niyas');
  assert.equal(niyasBal?.netBalance, 1500);

  const transfers = simplifySettlements(balances);
  assert.equal(transfers.length, 3);
  assert.equal(transfers.reduce((sum, t) => sum + t.amount, 0), 1500);

  // Arun settles 500 to Niyas
  const settlements: Settlement[] = [
    {
      id: 'st1',
      groupId: 'g1',
      payerMemberId: 'arun',
      receiverMemberId: 'niyas',
      amount: 500,
      status: 'completed',
      notes: '',
      createdBy: 'u1',
      createdAt: '',
    },
  ];

  const afterBalances = computeGroupBalances(members, expenses, splits, settlements);
  assert.equal(afterBalances.find((b) => b.memberId === 'arun')?.netBalance, 0);
  assert.equal(afterBalances.find((b) => b.memberId === 'niyas')?.netBalance, 1000);
});
