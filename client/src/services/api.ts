import {
  AiChatResponse,
  AiInsightsResponse,
  AnalyticsResponse,
  BudgetCategory,
  BudgetWithUsage,
  DashboardResponse,
  GroupDetails,
  Transaction,
  User,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || '/api';

let authToken: string | null = localStorage.getItem('splitsmart_token');

export function setApiToken(token: string | null) {
  authToken = token;
  if (token) {
    localStorage.setItem('splitsmart_token', token);
  } else {
    localStorage.removeItem('splitsmart_token');
  }
}

export function getApiToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code: string | undefined;
    try {
      const data = (await res.json()) as { error?: string; code?: string };
      if (data.error) message = data.error;
      code = data.code;
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(message, res.status, code);
  }

  return (await res.json()) as T;
}

async function downloadFile(path: string, filename: string): Promise<void> {
  const headers: Record<string, string> = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(`${API_BASE}${path}`, { headers });
  if (!res.ok) throw new ApiError('Failed to export file.', res.status);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  getConfig: () =>
    request<{ supabaseEnabled: boolean; aiConfigured: boolean; storageMode: string }>('/auth/config'),

  register: (payload: { name: string; email: string; password: string }) =>
    request<{ user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  startDemo: () =>
    request<{ user: User; token: string }>('/auth/demo', {
      method: 'POST',
    }),

  resetDemo: () =>
    request<{ ok: boolean }>('/auth/demo/reset', {
      method: 'POST',
    }),

  getMe: () =>
    request<{ user: User; supabaseEnabled: boolean; aiConfigured: boolean; storageMode: string }>(
      '/auth/me'
    ),

  getDashboard: (month: number, year: number) =>
    request<DashboardResponse>(`/dashboard?month=${month}&year=${year}`),

  listTransactions: (params?: {
    search?: string;
    category?: string;
    type?: string;
    startDate?: string;
    endDate?: string;
    month?: number;
    year?: number;
  }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.category && params.category !== 'All') q.set('category', params.category);
    if (params?.type && params.type !== 'all') q.set('type', params.type);
    if (params?.startDate) q.set('startDate', params.startDate);
    if (params?.endDate) q.set('endDate', params.endDate);
    if (params?.month && params?.year) {
      q.set('month', String(params.month));
      q.set('year', String(params.year));
    }
    const qs = q.toString();
    return request<{ transactions: Transaction[] }>(`/transactions${qs ? `?${qs}` : ''}`);
  },

  createTransaction: (payload: {
    title: string;
    amount: number;
    category: Transaction['category'];
    type: Transaction['type'];
    paymentMethod: Transaction['paymentMethod'];
    transactionDate: string;
    description: string;
    notes: string;
    isRecurring: boolean;
  }) =>
    request<{ transaction: Transaction }>('/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTransaction: (
    id: string,
    payload: Partial<{
      title: string;
      amount: number;
      category: Transaction['category'];
      type: Transaction['type'];
      paymentMethod: Transaction['paymentMethod'];
      transactionDate: string;
      description: string;
      notes: string;
      isRecurring: boolean;
    }>
  ) =>
    request<{ transaction: Transaction }>(`/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteTransaction: (id: string) =>
    request<{ ok: boolean }>(`/transactions/${id}`, { method: 'DELETE' }),

  listBudgets: (month: number, year: number) =>
    request<{ budgets: BudgetWithUsage[]; month: number; year: number }>(
      `/budgets?month=${month}&year=${year}`
    ),

  upsertBudget: (payload: {
    category: BudgetCategory;
    limitAmount: number;
    month: number;
    year: number;
  }) =>
    request<{ budget: BudgetWithUsage }>('/budgets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBudget: (id: string, limitAmount: number) =>
    request<{ budget: BudgetWithUsage }>(`/budgets/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ limitAmount }),
    }),

  deleteBudget: (id: string) => request<{ ok: boolean }>(`/budgets/${id}`, { method: 'DELETE' }),

  listGroups: () => request<{ groups: GroupDetails[] }>('/groups'),

  createGroup: (payload: {
    name: string;
    description: string;
    members: Array<{ name: string; email?: string }>;
  }) =>
    request<{ group: GroupDetails }>('/groups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteGroup: (groupId: string) =>
    request<{ ok: boolean }>(`/groups/${groupId}`, { method: 'DELETE' }),

  addGroupMember: (groupId: string, payload: { name: string; email?: string }) =>
    request<{ group: GroupDetails }>(`/groups/${groupId}/members`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  removeGroupMember: (groupId: string, memberId: string) =>
    request<{ group: GroupDetails }>(`/groups/${groupId}/members/${memberId}`, {
      method: 'DELETE',
    }),

  createGroupExpense: (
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
  ) =>
    request<{ group: GroupDetails }>(`/groups/${groupId}/expenses`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteGroupExpense: (groupId: string, expenseId: string) =>
    request<{ group: GroupDetails }>(`/groups/${groupId}/expenses/${expenseId}`, {
      method: 'DELETE',
    }),

  createSettlement: (
    groupId: string,
    payload: {
      payerMemberId: string;
      receiverMemberId: string;
      amount: number;
      notes?: string;
    }
  ) =>
    request<{ group: GroupDetails }>(`/groups/${groupId}/settlements`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAnalytics: (month: number, year: number, months = 6) =>
    request<AnalyticsResponse>(`/analytics?month=${month}&year=${year}&months=${months}`),

  exportCsv: (month?: number, year?: number) => {
    const qs = month && year ? `?month=${month}&year=${year}` : '';
    return downloadFile(`/export/csv${qs}`, 'split-smart-transactions.csv');
  },

  exportMonthlyReport: (month: number, year: number) =>
    downloadFile(
      `/export/report?month=${month}&year=${year}`,
      `split-smart-report-${year}-${String(month).padStart(2, '0')}.txt`
    ),

  getAiInsights: (month: number, year: number) =>
    request<AiInsightsResponse>(`/ai/insights?month=${month}&year=${year}`),

  askAi: (payload: { question: string; month: number; year: number }) =>
    request<AiChatResponse>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
