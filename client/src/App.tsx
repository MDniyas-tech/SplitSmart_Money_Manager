import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { AppShell } from './components/AppShell';
import { AuthScreen } from './components/AuthScreen';
import { ConfirmDialog } from './components/ConfirmDialog';
import { TransactionModal } from './components/TransactionModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AssistantPage } from './pages/AssistantPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { GroupsPage } from './pages/GroupsPage';
import { OverviewPage } from './pages/OverviewPage';
import { SettingsPage } from './pages/SettingsPage';
import { SplitExpensesPage } from './pages/SplitExpensesPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { api } from './services/api';
import {
  AiInsightsResponse,
  AnalyticsResponse,
  BudgetCategory,
  BudgetWithUsage,
  CurrencyCode,
  DashboardResponse,
  GroupDetails,
  NavTab,
  Transaction,
} from './types';

function SplitSmartWorkspace() {
  const { user, loading: authLoading, resetDemoData } = useAuth();
  const { showToast } = useToast();

  const now = new Date();
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [month, setMonth] = useState<number>(now.getUTCMonth() + 1);
  const [year, setYear] = useState<number>(now.getUTCFullYear());
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [searchQuery, setSearchQuery] = useState('');
  const [analyticsRange, setAnalyticsRange] = useState(6);

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<BudgetWithUsage[]>([]);
  const [groups, setGroups] = useState<GroupDetails[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [aiInsights, setAiInsights] = useState<AiInsightsResponse | null>(null);

  const [dataLoading, setDataLoading] = useState(false);

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalType, setTxModalType] = useState<'income' | 'expense'>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setDataLoading(true);
    try {
      const [dashRes, txRes, budRes, grpRes, anaRes, aiRes] = await Promise.all([
        api.getDashboard(month, year),
        api.listTransactions(),
        api.listBudgets(month, year),
        api.listGroups(),
        api.getAnalytics(month, year, analyticsRange),
        api.getAiInsights(month, year),
      ]);
      setDashboard(dashRes);
      setTransactions(txRes.transactions);
      setBudgets(budRes.budgets);
      setGroups(grpRes.groups);
      setSelectedGroupId((prev) =>
        prev && grpRes.groups.some((g) => g.id === prev) ? prev : grpRes.groups[0]?.id ?? null
      );
      setAnalytics(anaRes);
      setAiInsights(aiRes);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load financial data.', 'error');
    } finally {
      setDataLoading(false);
    }
  }, [user, month, year, analyticsRange, showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#101B2D] flex items-center justify-center text-sm text-[#A9B7C7]">
        Loading Split Smart...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const handleSaveTransaction = async (
    payload: Parameters<typeof api.createTransaction>[0]
  ) => {
    if (editingTx) {
      await api.updateTransaction(editingTx.id, payload);
      showToast('Transaction updated.', 'success');
    } else {
      await api.createTransaction(payload);
      showToast(
        `${payload.type === 'income' ? 'Income' : 'Expense'} added.`,
        'success'
      );
    }
    setEditingTx(null);
    await loadAll();
  };

  const handleSaveBudget = async (category: BudgetCategory, limitAmount: number) => {
    await api.upsertBudget({ category, limitAmount, month, year });
    showToast(`${category} budget saved.`, 'success');
    await loadAll();
  };

  const handleCreateGroup = async (payload: {
    name: string;
    description: string;
    members: Array<{ name: string; email?: string }>;
  }) => {
    const res = await api.createGroup(payload);
    showToast(`Group "${res.group.name}" created.`, 'success');
    setSelectedGroupId(res.group.id);
    await loadAll();
  };

  const handleAddMember = async (groupId: string, name: string, email?: string) => {
    try {
      await api.addGroupMember(groupId, { name, email });
      showToast(`${name} added to group.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add member.', 'error');
    }
  };

  const handleRemoveMember = async (groupId: string, memberId: string) => {
    try {
      await api.removeGroupMember(groupId, memberId);
      showToast('Member removed.', 'info');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not remove member.', 'error');
    }
  };

  const handleCreateGroupExpense = async (
    groupId: string,
    payload: Parameters<typeof api.createGroupExpense>[1]
  ) => {
    await api.createGroupExpense(groupId, payload);
    showToast(`Split expense "${payload.title}" added.`, 'success');
    await loadAll();
  };

  const handleRecordSettlement = async (
    groupId: string,
    payload: Parameters<typeof api.createSettlement>[1]
  ) => {
    await api.createSettlement(groupId, payload);
    showToast('Settlement recorded.', 'success');
    await loadAll();
  };

  const handleRefreshDemo = async () => {
    await resetDemoData();
    showToast('Demo sample data restored.', 'info');
    await loadAll();
  };

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        currency={currency}
        onCurrencyChange={setCurrency}
        month={month}
        year={year}
        onMonthChange={(m, y) => {
          setMonth(m);
          setYear(y);
        }}
        alerts={dashboard?.alerts ?? []}
        onOpenAddExpense={() => {
          setEditingTx(null);
          setTxModalType('expense');
          setTxModalOpen(true);
        }}
        onRefreshDemo={handleRefreshDemo}
      >
        {activeTab === 'overview' && (
          <OverviewPage
            data={dashboard}
            loading={dataLoading && !dashboard}
            currency={currency}
            month={month}
            year={year}
            onNavigate={setActiveTab}
            onEditTransaction={(tx) => {
              setEditingTx(tx);
              setTxModalType(tx.type);
              setTxModalOpen(true);
            }}
            onQuickAddIncome={() => {
              setEditingTx(null);
              setTxModalType('income');
              setTxModalOpen(true);
            }}
            onQuickAddExpense={() => {
              setEditingTx(null);
              setTxModalType('expense');
              setTxModalOpen(true);
            }}
          />
        )}

        {activeTab === 'transactions' && (
          <TransactionsPage
            transactions={transactions}
            loading={dataLoading && transactions.length === 0}
            currency={currency}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onAddTransaction={(type) => {
              setEditingTx(null);
              setTxModalType(type);
              setTxModalOpen(true);
            }}
            onEditTransaction={(tx) => {
              setEditingTx(tx);
              setTxModalType(tx.type);
              setTxModalOpen(true);
            }}
            onDeleteTransaction={(tx) =>
              setConfirmState({
                open: true,
                title: 'Delete Transaction',
                description: `Are you sure you want to delete "${tx.title}"? This updates your dashboard and budgets immediately.`,
                onConfirm: async () => {
                  await api.deleteTransaction(tx.id);
                  showToast('Transaction deleted.', 'info');
                  await loadAll();
                },
              })
            }
            onExportCsv={() => api.exportCsv()}
          />
        )}

        {activeTab === 'budgets' && (
          <BudgetsPage
            budgets={budgets}
            loading={dataLoading && budgets.length === 0}
            currency={currency}
            month={month}
            year={year}
            onSaveBudget={handleSaveBudget}
            onDeleteBudget={(b) =>
              setConfirmState({
                open: true,
                title: 'Delete Budget',
                description: `Remove the ${b.category} monthly budget limit?`,
                onConfirm: async () => {
                  await api.deleteBudget(b.id);
                  showToast(`${b.category} budget removed.`, 'info');
                  await loadAll();
                },
              })
            }
          />
        )}

        {activeTab === 'split' && (
          <SplitExpensesPage
            groups={groups}
            loading={dataLoading && groups.length === 0}
            currency={currency}
            selectedGroupId={selectedGroupId}
            onSelectGroup={setSelectedGroupId}
            onOpenGroupsTab={() => setActiveTab('groups')}
            onCreateGroupExpense={handleCreateGroupExpense}
            onDeleteGroupExpense={(groupId, expenseId, title) =>
              setConfirmState({
                open: true,
                title: 'Delete Group Expense',
                description: `Delete "${title}" and recalculate member balances?`,
                onConfirm: async () => {
                  await api.deleteGroupExpense(groupId, expenseId);
                  showToast('Group expense deleted.', 'info');
                  await loadAll();
                },
              })
            }
            onRecordSettlement={handleRecordSettlement}
          />
        )}

        {activeTab === 'groups' && (
          <GroupsPage
            groups={groups}
            loading={dataLoading && groups.length === 0}
            currency={currency}
            onCreateGroup={handleCreateGroup}
            onDeleteGroup={(g) =>
              setConfirmState({
                open: true,
                title: 'Delete Group',
                description: `Delete "${g.name}" and all of its split expenses and settlements?`,
                onConfirm: async () => {
                  await api.deleteGroup(g.id);
                  showToast(`Group "${g.name}" deleted.`, 'info');
                  await loadAll();
                },
              })
            }
            onAddMember={handleAddMember}
            onRemoveMember={handleRemoveMember}
            onOpenSplitForGroup={(groupId) => {
              setSelectedGroupId(groupId);
              setActiveTab('split');
            }}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsPage
            data={analytics}
            loading={dataLoading && !analytics}
            currency={currency}
            month={month}
            year={year}
            monthsRange={analyticsRange}
            onMonthsRangeChange={setAnalyticsRange}
            onExportCsv={() => api.exportCsv(month, year)}
            onExportReport={() => api.exportMonthlyReport(month, year)}
          />
        )}

        {activeTab === 'assistant' && (
          <AssistantPage
            insights={aiInsights}
            loading={dataLoading && !aiInsights}
            currency={currency}
            month={month}
            year={year}
            onAskQuestion={(question) => api.askAi({ question, month, year })}
            onApplyBudgetRecommendation={async (cat, limit) => {
              await handleSaveBudget(cat, limit);
              setActiveTab('budgets');
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPage
            currency={currency}
            onCurrencyChange={setCurrency}
            onResetDemo={handleRefreshDemo}
          />
        )}
      </AppShell>

      <TransactionModal
        open={txModalOpen}
        initialData={editingTx}
        defaultType={txModalType}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
      />

      <ConfirmDialog
        open={Boolean(confirmState?.open)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          if (!confirmState) return;
          try {
            await confirmState.onConfirm();
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
          } finally {
            setConfirmState(null);
          }
        }}
      />
    </>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AuthProvider>
          <SplitSmartWorkspace />
        </AuthProvider>
      </ToastProvider>
    </MotionConfig>
  );
}

export default App;
