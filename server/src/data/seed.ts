import crypto from 'node:crypto';
import {
  Budget,
  ExpenseSplit,
  Group,
  GroupExpense,
  GroupMember,
  Settlement,
  Transaction,
} from '../types/domain.js';

export const DEMO_USER_ID = '00000000-0000-4000-8000-000000000001';
export const DEMO_USER_EMAIL = 'demo@splitsmart.app';
export const DEMO_USER_NAME = 'Niyas';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getMonthStrings(offsetMonths = 0): { year: number; month: number; ym: string } {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offsetMonths, 1));
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  return { year, month, ym: `${year}-${pad2(month)}` };
}

export interface DemoDataset {
  transactions: Transaction[];
  budgets: Budget[];
  groups: Group[];
  groupMembers: GroupMember[];
  groupExpenses: GroupExpense[];
  expenseSplits: ExpenseSplit[];
  settlements: Settlement[];
}

export function buildDemoDatasetForUser(
  userId: string,
  userName = DEMO_USER_NAME,
  userEmail = DEMO_USER_EMAIL
): DemoDataset {
  const curr = getMonthStrings(0);
  const prev1 = getMonthStrings(-1);
  const prev2 = getMonthStrings(-2);
  const nowIso = new Date().toISOString();

  const makeTx = (
    title: string,
    amount: number,
    category: Transaction['category'],
    type: Transaction['type'],
    paymentMethod: Transaction['paymentMethod'],
    ym: string,
    day: number,
    description: string,
    notes = '',
    isRecurring = false
  ): Transaction => ({
    id: crypto.randomUUID(),
    userId,
    title,
    amount,
    category,
    type,
    paymentMethod,
    transactionDate: `${ym}-${pad2(day)}`,
    description,
    notes,
    isRecurring,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  // Current month totals:
  // Income: Salary 35,000
  // Expenses: 2500 + 1200 + 850 + 1500 + 799 + 6500 + 2800 + 1251 + 1100 = 18,500
  // Remaining: 16,500 (including 8,000 designated monthly savings target / net retained)
  const transactions: Transaction[] = [
    makeTx(
      'Salary',
      35000,
      'Salary',
      'income',
      'Bank Transfer',
      curr.ym,
      1,
      'Monthly salary credit',
      'Sample demo income',
      true
    ),
    makeTx(
      'Room & Utilities Share',
      6500,
      'Bills',
      'expense',
      'UPI',
      curr.ym,
      2,
      'Monthly apartment rent & maintenance share',
      'Recurring monthly payment',
      true
    ),
    makeTx(
      'Groceries',
      2500,
      'Food',
      'expense',
      'UPI',
      curr.ym,
      3,
      'Fresh produce, pantry staples, and dairy',
      'Weekly supermarket haul'
    ),
    makeTx(
      'Internet Bill',
      799,
      'Bills',
      'expense',
      'UPI',
      curr.ym,
      5,
      'Fiber broadband monthly plan',
      'Auto-pay enabled',
      true
    ),
    makeTx(
      'College Transport',
      1200,
      'Transport',
      'expense',
      'UPI',
      curr.ym,
      6,
      'Metro pass and daily commute rides',
      'Monthly transit recharge',
      true
    ),
    makeTx(
      'Textbooks & Course Fee',
      2800,
      'Education',
      'expense',
      'Debit Card',
      curr.ym,
      7,
      'Semester reference books and online certification lab',
      ''
    ),
    makeTx(
      'Restaurant',
      850,
      'Food',
      'expense',
      'Credit Card',
      curr.ym,
      8,
      'Lunch with project teammates',
      ''
    ),
    makeTx(
      'Shopping',
      1500,
      'Shopping',
      'expense',
      'Credit Card',
      curr.ym,
      9,
      'Winter hoodie and desk accessories',
      ''
    ),
    makeTx(
      'Pharmacy & Wellness',
      1100,
      'Health',
      'expense',
      'UPI',
      curr.ym,
      10,
      'Multivitamins and dental checkup',
      ''
    ),
    makeTx(
      'Movie & Weekend Outing',
      1251,
      'Entertainment',
      'expense',
      'UPI',
      curr.ym,
      11,
      'IMAX movie tickets and snacks',
      'Nearing monthly entertainment budget'
    ),

    // Previous month (-1)
    makeTx('Salary', 35000, 'Salary', 'income', 'Bank Transfer', prev1.ym, 1, 'Monthly salary credit', '', true),
    makeTx('Freelance Income', 3000, 'Freelance', 'income', 'Bank Transfer', prev1.ym, 14, 'UI component consulting sprint', 'Side project payout'),
    makeTx('Room & Utilities Share', 6500, 'Bills', 'expense', 'UPI', prev1.ym, 2, 'Monthly apartment rent', '', true),
    makeTx('Groceries & Kitchen', 3100, 'Food', 'expense', 'UPI', prev1.ym, 6, 'Monthly groceries', ''),
    makeTx('College Transport', 1150, 'Transport', 'expense', 'UPI', prev1.ym, 8, 'Metro & cab rides', '', true),
    makeTx('Internet Bill', 799, 'Bills', 'expense', 'UPI', prev1.ym, 5, 'Fiber broadband', '', true),
    makeTx('Online Course Subscription', 1900, 'Education', 'expense', 'Credit Card', prev1.ym, 12, 'Full-stack architecture workshop', ''),
    makeTx('Weekend Dinner', 1420, 'Food', 'expense', 'UPI', prev1.ym, 18, 'South Indian dinner out', ''),
    makeTx('Shopping & Footwear', 2200, 'Shopping', 'expense', 'Debit Card', prev1.ym, 21, 'Running shoes', ''),
    makeTx('Streaming & Gaming', 649, 'Entertainment', 'expense', 'UPI', prev1.ym, 24, 'OTT + music plans', '', true),

    // Two months ago (-2)
    makeTx('Salary', 34000, 'Salary', 'income', 'Bank Transfer', prev2.ym, 1, 'Monthly salary credit', '', true),
    makeTx('Freelance Income', 4500, 'Freelance', 'income', 'Bank Transfer', prev2.ym, 19, 'Landing page build', ''),
    makeTx('Room & Utilities Share', 6500, 'Bills', 'expense', 'UPI', prev2.ym, 2, 'Monthly apartment rent', '', true),
    makeTx('Groceries', 2750, 'Food', 'expense', 'UPI', prev2.ym, 7, 'Supermarket groceries', ''),
    makeTx('Bus & Metro Pass', 1050, 'Transport', 'expense', 'UPI', prev2.ym, 9, 'Transit pass', '', true),
    makeTx('Internet Bill', 799, 'Bills', 'expense', 'UPI', prev2.ym, 5, 'Fiber broadband', '', true),
    makeTx('Trip to Pondicherry', 3600, 'Travel', 'expense', 'Credit Card', prev2.ym, 15, 'Weekend hostel and scooter rental', ''),
    makeTx('Books & Stationery', 1350, 'Education', 'expense', 'UPI', prev2.ym, 20, 'Notebooks and reference guide', ''),
  ];

  const budgets: Budget[] = [
    { id: crypto.randomUUID(), userId, category: 'Food', limitAmount: 5000, month: curr.month, year: curr.year, createdAt: nowIso },
    { id: crypto.randomUUID(), userId, category: 'Transport', limitAmount: 2000, month: curr.month, year: curr.year, createdAt: nowIso },
    { id: crypto.randomUUID(), userId, category: 'Shopping', limitAmount: 3000, month: curr.month, year: curr.year, createdAt: nowIso },
    { id: crypto.randomUUID(), userId, category: 'Entertainment', limitAmount: 1500, month: curr.month, year: curr.year, createdAt: nowIso },
    { id: crypto.randomUUID(), userId, category: 'Education', limitAmount: 4000, month: curr.month, year: curr.year, createdAt: nowIso },
    { id: crypto.randomUUID(), userId, category: 'Bills', limitAmount: 7500, month: curr.month, year: curr.year, createdAt: nowIso },
  ];

  // Groups
  const g1Id = crypto.randomUUID();
  const g2Id = crypto.randomUUID();

  const g1M1 = crypto.randomUUID(); // Niyas (owner)
  const g1M2 = crypto.randomUUID(); // Arun
  const g1M3 = crypto.randomUUID(); // Rahul
  const g1M4 = crypto.randomUUID(); // Karthik

  const g2M1 = crypto.randomUUID(); // Niyas (owner)
  const g2M2 = crypto.randomUUID(); // Arun
  const g2M3 = crypto.randomUUID(); // Vikram

  const groups: Group[] = [
    {
      id: g1Id,
      name: 'College Friends',
      description: 'Dinners, outings, and shared campus plans',
      createdBy: userId,
      createdAt: nowIso,
    },
    {
      id: g2Id,
      name: 'Roommates',
      description: 'Shared apartment bills and groceries',
      createdBy: userId,
      createdAt: nowIso,
    },
  ];

  const groupMembers: GroupMember[] = [
    { id: g1M1, groupId: g1Id, userId, name: userName, email: userEmail, createdAt: nowIso },
    { id: g1M2, groupId: g1Id, userId: null, name: 'Arun', email: 'arun@example.com', createdAt: nowIso },
    { id: g1M3, groupId: g1Id, userId: null, name: 'Rahul', email: 'rahul@example.com', createdAt: nowIso },
    { id: g1M4, groupId: g1Id, userId: null, name: 'Karthik', email: 'karthik@example.com', createdAt: nowIso },

    { id: g2M1, groupId: g2Id, userId, name: userName, email: userEmail, createdAt: nowIso },
    { id: g2M2, groupId: g2Id, userId: null, name: 'Arun', email: 'arun@example.com', createdAt: nowIso },
    { id: g2M3, groupId: g2Id, userId: null, name: 'Vikram', email: 'vikram@example.com', createdAt: nowIso },
  ];

  const e1Id = crypto.randomUUID();
  const e2Id = crypto.randomUUID();
  const e3Id = crypto.randomUUID();

  const groupExpenses: GroupExpense[] = [
    {
      id: e1Id,
      groupId: g1Id,
      paidByMemberId: g1M1,
      title: 'Dinner',
      totalAmount: 2000,
      splitType: 'equal',
      expenseDate: `${curr.ym}-08`,
      notes: 'Team celebration dinner (sample group expense)',
      createdBy: userId,
      createdAt: nowIso,
    },
    {
      id: e2Id,
      groupId: g1Id,
      paidByMemberId: g1M2,
      title: 'Movie & Popcorn',
      totalAmount: 1200,
      splitType: 'equal',
      expenseDate: `${curr.ym}-10`,
      notes: 'Friday evening show',
      createdBy: userId,
      createdAt: nowIso,
    },
    {
      id: e3Id,
      groupId: g2Id,
      paidByMemberId: g2M1,
      title: 'Electricity & Water Bill',
      totalAmount: 2400,
      splitType: 'equal',
      expenseDate: `${curr.ym}-05`,
      notes: 'Monthly flat utilities',
      createdBy: userId,
      createdAt: nowIso,
    },
  ];

  const expenseSplits: ExpenseSplit[] = [
    // Dinner ₹2,000 -> ₹500 each
    { id: crypto.randomUUID(), expenseId: e1Id, memberId: g1M1, userId, shareAmount: 500, percentage: 25, settledAmount: 0 },
    { id: crypto.randomUUID(), expenseId: e1Id, memberId: g1M2, userId: null, shareAmount: 500, percentage: 25, settledAmount: 0 },
    { id: crypto.randomUUID(), expenseId: e1Id, memberId: g1M3, userId: null, shareAmount: 500, percentage: 25, settledAmount: 0 },
    { id: crypto.randomUUID(), expenseId: e1Id, memberId: g1M4, userId: null, shareAmount: 500, percentage: 25, settledAmount: 0 },

    // Movie ₹1,200 -> ₹300 each
    { id: crypto.randomUUID(), expenseId: e2Id, memberId: g1M1, userId, shareAmount: 300, percentage: 25, settledAmount: 0 },
    { id: crypto.randomUUID(), expenseId: e2Id, memberId: g1M2, userId: null, shareAmount: 300, percentage: 25, settledAmount: 0 },
    { id: crypto.randomUUID(), expenseId: e2Id, memberId: g1M3, userId: null, shareAmount: 300, percentage: 25, settledAmount: 0 },
    { id: crypto.randomUUID(), expenseId: e2Id, memberId: g1M4, userId: null, shareAmount: 300, percentage: 25, settledAmount: 0 },

    // Electricity ₹2,400 -> ₹800 each
    { id: crypto.randomUUID(), expenseId: e3Id, memberId: g2M1, userId, shareAmount: 800, percentage: 33.33, settledAmount: 0 },
    { id: crypto.randomUUID(), expenseId: e3Id, memberId: g2M2, userId: null, shareAmount: 800, percentage: 33.33, settledAmount: 0 },
    { id: crypto.randomUUID(), expenseId: e3Id, memberId: g2M3, userId: null, shareAmount: 800, percentage: 33.34, settledAmount: 0 },
  ];

  const settlements: Settlement[] = [
    {
      id: crypto.randomUUID(),
      groupId: g1Id,
      payerMemberId: g1M3,
      receiverMemberId: g1M1,
      amount: 300,
      status: 'completed',
      notes: 'Partial UPI settlement from Rahul',
      createdBy: userId,
      createdAt: nowIso,
    },
  ];

  return {
    transactions,
    budgets,
    groups,
    groupMembers,
    groupExpenses,
    expenseSplits,
    settlements,
  };
}
