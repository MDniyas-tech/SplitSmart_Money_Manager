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

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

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
  type: 'income' | 'expense';
  paymentMethod: PaymentMethod;
  transactionDate: string;
  description: string;
  notes: string;
  isRecurring: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetWithUsage {
  id: string;
  userId: string;
  category: BudgetCategory;
  limitAmount: number;
  month: number;
  year: number;
  spentAmount: number;
  remainingAmount: number;
  utilizationPercent: number;
  status: 'healthy' | 'warning' | 'exceeded';
}

export interface SmartAlert {
  id: string;
  severity: 'warning' | 'danger' | 'info';
  title: string;
  message: string;
  category?: string;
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
  paidByName: string;
  title: string;
  totalAmount: number;
  splitType: 'equal' | 'custom' | 'percentage';
  expenseDate: string;
  notes: string;
  createdBy: string;
  createdAt: string;
  splits: Array<{
    id: string;
    expenseId: string;
    memberId: string;
    memberName: string;
    shareAmount: number;
    percentage: number | null;
  }>;
}

export interface Settlement {
  id: string;
  groupId: string;
  payerMemberId: string;
  payerName: string;
  receiverMemberId: string;
  receiverName: string;
  amount: number;
  status: 'pending' | 'completed';
  notes: string;
  createdAt: string;
}

export interface MemberBalance {
  memberId: string;
  name: string;
  totalPaid: number;
  totalShare: number;
  settlementsPaid: number;
  settlementsReceived: number;
  netBalance: number;
}

export interface SimplifiedTransfer {
  fromMemberId: string;
  fromName: string;
  toMemberId: string;
  toName: string;
  amount: number;
}

export interface GroupDetails {
  id: string;
  name: string;
  description: string;
  createdBy: string;
  createdAt: string;
  members: GroupMember[];
  expenses: GroupExpense[];
  settlements: Settlement[];
  balances: MemberBalance[];
  simplifiedTransfers: SimplifiedTransfer[];
  totalGroupSpend: number;
  outstandingTotal: number;
}

export interface DashboardResponse {
  month: number;
  year: number;
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  remainingAmount: number;
  monthlySavings: number;
  savingsRatePercent: number;
  totalBudgetLimit: number;
  totalBudgetSpent: number;
  remainingMonthlyBudget: number;
  categoryBreakdown: Array<{ category: string; amount: number; percentage: number }>;
  monthlySeries: Array<{
    monthKey: string;
    label: string;
    income: number;
    expenses: number;
    savings: number;
  }>;
  dailyExpenseSeries: Array<{ day: string; amount: number }>;
  budgets: BudgetWithUsage[];
  alerts: SmartAlert[];
  upcomingRecurring: Array<{
    id: string;
    title: string;
    category: string;
    amount: number;
    dueDay: number;
    paymentMethod: string;
  }>;
  recentTransactions: Transaction[];
  groupBalances: Array<{
    id: string;
    name: string;
    memberCount: number;
    totalGroupSpend: number;
    outstandingTotal: number;
    myNetBalance: number;
  }>;
}

export interface AnalyticsResponse {
  monthsCount: number;
  monthlyIncomeVsExpenses: Array<{
    monthKey: string;
    label: string;
    income: number;
    expenses: number;
    savings: number;
  }>;
  weeklySpendingTrends: Array<{ weekLabel: string; amount: number }>;
  categoryBreakdown: Array<{ category: string; amount: number; percentage: number }>;
  monthComparison: Array<{
    category: string;
    currentMonth: number;
    previousMonth: number;
    changePercent: number;
  }>;
  groupOverview: Array<{
    groupId: string;
    groupName: string;
    totalSpend: number;
    outstandingTotal: number;
    memberCount: number;
  }>;
}

export interface AiInsightsResponse {
  mode: 'gemini' | 'deterministic';
  modelLabel: string;
  summary: string;
  highlights: string[];
  budgetRecommendations: Array<{
    category: string;
    recommendedLimit: number;
    currentAverage: number;
    reason: string;
  }>;
  alerts: Array<{
    severity: 'warning' | 'danger' | 'info';
    title: string;
    message: string;
  }>;
}

export interface AiChatResponse {
  mode: 'gemini' | 'deterministic';
  modelLabel: string;
  answer: string;
  referencedPeriod: string;
  disclaimer?: string;
}

export type NavTab =
  | 'overview'
  | 'transactions'
  | 'budgets'
  | 'split'
  | 'groups'
  | 'analytics'
  | 'assistant'
  | 'settings';
