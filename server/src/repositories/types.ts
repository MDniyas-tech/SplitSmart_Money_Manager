import {
  Budget,
  Group,
  GroupDetails,
  GroupExpense,
  GroupMember,
  Settlement,
  SplitType,
  Transaction,
  User,
} from '../types/domain.js';

export interface CreateTransactionInput {
  title: string;
  amount: number;
  category: Transaction['category'];
  type: Transaction['type'];
  paymentMethod: Transaction['paymentMethod'];
  transactionDate: string;
  description: string;
  notes: string;
  isRecurring: boolean;
}

export interface UpsertBudgetInput {
  category: Budget['category'];
  limitAmount: number;
  month: number;
  year: number;
}

export interface CreateGroupInput {
  name: string;
  description: string;
  members: Array<{ name: string; email?: string }>;
}

export interface CreateGroupExpenseInput {
  title: string;
  totalAmount: number;
  paidByMemberId: string;
  splitType: SplitType;
  expenseDate: string;
  notes: string;
  splits: Array<{
    memberId: string;
    shareAmount: number;
    percentage: number | null;
  }>;
}

export interface CreateSettlementInput {
  payerMemberId: string;
  receiverMemberId: string;
  amount: number;
  notes: string;
}

export interface DataStore {
  readonly mode: 'supabase' | 'local';

  // Auth & Users
  getUserById(userId: string): Promise<User | null>;
  registerLocalUser?(name: string, email: string, password: string): Promise<{ user: User; token: string }>;
  loginLocalUser?(email: string, password: string): Promise<{ user: User; token: string }>;
  getOrCreateDemoSession(): Promise<{ user: User; token: string }>;
  resetDemoUser(): Promise<void>;
  ensureUserProfile(user: User): Promise<User>;

  // Transactions
  listTransactions(userId: string): Promise<Transaction[]>;
  createTransaction(userId: string, input: CreateTransactionInput): Promise<Transaction>;
  updateTransaction(
    userId: string,
    transactionId: string,
    patch: Partial<CreateTransactionInput>
  ): Promise<Transaction>;
  deleteTransaction(userId: string, transactionId: string): Promise<void>;

  // Budgets
  listBudgets(userId: string, month?: number, year?: number): Promise<Budget[]>;
  upsertBudget(userId: string, input: UpsertBudgetInput): Promise<Budget>;
  updateBudget(userId: string, budgetId: string, limitAmount: number): Promise<Budget>;
  deleteBudget(userId: string, budgetId: string): Promise<void>;

  // Groups & Splitting
  listGroupsForUser(userId: string): Promise<GroupDetails[]>;
  getGroupDetailsForUser(userId: string, groupId: string): Promise<GroupDetails>;
  createGroup(userId: string, ownerName: string, ownerEmail: string, input: CreateGroupInput): Promise<GroupDetails>;
  deleteGroup(userId: string, groupId: string): Promise<void>;
  addGroupMember(
    userId: string,
    groupId: string,
    member: { name: string; email?: string }
  ): Promise<GroupMember>;
  removeGroupMember(userId: string, groupId: string, memberId: string): Promise<void>;
  createGroupExpense(userId: string, groupId: string, input: CreateGroupExpenseInput): Promise<GroupExpense>;
  deleteGroupExpense(userId: string, groupId: string, expenseId: string): Promise<void>;
  createSettlement(userId: string, groupId: string, input: CreateSettlementInput): Promise<Settlement>;
}
