export const TRANSACTION_CATEGORIES = [
  'Food',
  'Shopping',
  'Transport',
  'Education',
  'Entertainment',
  'Health',
  'Bills',
  'Travel',
  'Salary',
  'Freelance',
  'Other',
] as const;

export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number];

export const BUDGET_CATEGORIES = [
  'Food',
  'Shopping',
  'Transport',
  'Education',
  'Entertainment',
  'Health',
  'Bills',
  'Travel',
  'Other',
] as const;

export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number];

export const TRANSACTION_TYPES = ['income', 'expense'] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const PAYMENT_METHODS = [
  'UPI',
  'Debit Card',
  'Credit Card',
  'Cash',
  'Net Banking',
  'Wallet',
  'Bank Transfer',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const SPLIT_TYPES = ['equal', 'custom', 'percentage'] as const;
export type SplitType = (typeof SPLIT_TYPES)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface Transaction {
  id: string;
  userId: string;
  title: string;
  amount: number;
  category: TransactionCategory;
  type: TransactionType;
  paymentMethod: PaymentMethod;
  transactionDate: string; // YYYY-MM-DD
  description: string;
  notes: string;
  isRecurring: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  userId: string;
  category: BudgetCategory;
  limitAmount: number;
  month: number; // 1-12
  year: number;
  createdAt: string;
}

export interface BudgetWithUsage extends Budget {
  spentAmount: number;
  remainingAmount: number;
  utilizationPercent: number;
  status: 'healthy' | 'warning' | 'exceeded';
}

export interface Group {
  id: string;
  name: string;
  description: string;
  createdBy: string;
  createdAt: string;
}

export interface GroupMember {
  id: string;
  groupId: string;
  userId: string | null;
  name: string;
  email: string | null;
  createdAt: string;
}

export interface GroupExpense {
  id: string;
  groupId: string;
  paidByMemberId: string;
  title: string;
  totalAmount: number;
  splitType: SplitType;
  expenseDate: string;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface ExpenseSplit {
  id: string;
  expenseId: string;
  memberId: string;
  userId: string | null;
  shareAmount: number;
  percentage: number | null;
  settledAmount: number;
}

export interface Settlement {
  id: string;
  groupId: string;
  payerMemberId: string;
  receiverMemberId: string;
  amount: number;
  status: 'pending' | 'completed';
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface MemberBalance {
  memberId: string;
  name: string;
  totalPaid: number;
  totalShare: number;
  settlementsPaid: number;
  settlementsReceived: number;
  netBalance: number; // positive = owed money, negative = owes money
}

export interface SimplifiedTransfer {
  fromMemberId: string;
  fromName: string;
  toMemberId: string;
  toName: string;
  amount: number;
}

export interface GroupDetails extends Group {
  members: GroupMember[];
  expenses: Array<
    GroupExpense & {
      paidByName: string;
      splits: Array<ExpenseSplit & { memberName: string }>;
    }
  >;
  settlements: Array<
    Settlement & {
      payerName: string;
      receiverName: string;
    }
  >;
  balances: MemberBalance[];
  simplifiedTransfers: SimplifiedTransfer[];
  totalGroupSpend: number;
  outstandingTotal: number;
}

export class AppError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = 'BAD_REQUEST') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}
