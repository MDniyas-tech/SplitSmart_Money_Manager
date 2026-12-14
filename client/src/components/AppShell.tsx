import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Split,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CurrencyCode, NavTab, SmartAlert } from '../types';
import { getMonthLabel } from '../utils/format';
import { BrandLogo } from './BrandLogo';

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  month: number;
  year: number;
  onMonthChange: (m: number, y: number) => void;
  alerts: SmartAlert[];
  onOpenAddExpense: () => void;
  onRefreshDemo: () => Promise<void>;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'budgets', label: 'My Budgets', icon: PiggyBank },
  { id: 'split', label: 'Split Expenses', icon: Split },
  { id: 'groups', label: 'Groups', icon: Users },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'assistant', label: 'AI Assistant', icon: Sparkles },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  currency,
  onCurrencyChange,
  month,
  year,
  onMonthChange,
  alerts,
  onOpenAddExpense,
  onRefreshDemo,
  children,
}) => {
  const { user, logout } = useAuth();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const shiftMonth = (delta: number) => {
    const dt = new Date(Date.UTC(year, month - 1 + delta, 1));
    onMonthChange(dt.getUTCMonth() + 1, dt.getUTCFullYear());
  };

  const renderNavList = (onPick?: () => void) => (
    <nav className="space-y-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSelectTab(item.id);
              onPick?.();
            }}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
              active
                ? 'bg-[#192A3E] text-[#F5F7FA] border border-[#293B50] shadow-sm'
                : 'text-[#A9B7C7] hover:text-[#F5F7FA] hover:bg-[#192A3E]/60 border border-transparent'
            }`}
          >
            <Icon
              className={`w-4 h-4 shrink-0 ${
                active
                  ? item.id === 'assistant'
                    ? 'text-[#A78BFA]'
                    : 'text-[#21C58E]'
                  : 'text-[#73859B]'
              }`}
            />
            <span className="truncate">{item.label}</span>
            {item.id === 'assistant' && (
              <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-md bg-[#A78BFA]/15 text-[#A78BFA] font-semibold">
                AI
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#101B2D] text-[#F5F7FA] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#142236] border-r border-[#293B50] p-4 z-30">
        <div className="px-2 py-2 mb-6">
          <BrandLogo showTagline />
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavList()}</div>

        {user?.isDemo && (
          <div className="mt-4 rounded-xl bg-[#192A3E] border border-[#21C58E]/30 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#21C58E]">
                Demo Mode
              </span>
              <button
                type="button"
                onClick={onRefreshDemo}
                className="text-[11px] text-[#A9B7C7] hover:text-[#F5F7FA] flex items-center gap-1"
                title="Reset sample demo data"
              >
                <RefreshCw className="w-3 h-3" />
                Reset
              </button>
            </div>
            <p className="text-[11px] text-[#A9B7C7] leading-snug">
              Showing sample fintech records. All changes persist in your local demo session.
            </p>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-y-0 left-0 w-64 bg-[#142236] border-r border-[#293B50] p-4 flex flex-col z-10"
            >
              <div className="flex items-center justify-between mb-6 px-1">
                <BrandLogo />
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="p-1.5 rounded-lg text-[#A9B7C7] hover:text-[#F5F7FA]"
                  aria-label="Close navigation menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                {renderNavList(() => setMobileDrawerOpen(false))}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Navigation */}
        <header className="sticky top-0 z-20 bg-[#101B2D]/85 backdrop-blur-md border-b border-[#293B50] px-4 sm:px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3 max-w-7xl mx-auto">
            <div className="flex items-center gap-3 flex-1 min-w-[200px]">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-[#142236] border border-[#293B50] text-[#A9B7C7] hover:text-[#F5F7FA]"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-[#73859B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    if (e.target.value.trim() && activeTab !== 'transactions') {
                      onSelectTab('transactions');
                    }
                  }}
                  placeholder="Search transactions, categories..."
                  className="w-full rounded-xl bg-[#142236] border border-[#293B50] pl-9 pr-3 py-2 text-xs sm:text-sm text-[#F5F7FA] placeholder-[#73859B] focus:outline-none focus:border-[#65A9FF]"
                />
              </div>

              {/* Month switcher */}
              <div className="hidden md:flex items-center gap-1 rounded-xl bg-[#142236] border border-[#293B50] px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="p-1 rounded-lg text-[#A9B7C7] hover:text-[#F5F7FA] hover:bg-[#192A3E]"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-medium text-[#F5F7FA] px-2 min-w-[116px] text-center">
                  {getMonthLabel(month, year)}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="p-1 rounded-lg text-[#A9B7C7] hover:text-[#F5F7FA] hover:bg-[#192A3E]"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {/* Currency selector */}
              <select
                value={currency}
                onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
                aria-label="Currency selector"
                className="rounded-xl bg-[#142236] border border-[#293B50] px-2.5 py-2 text-xs font-medium text-[#F5F7FA] focus:outline-none focus:border-[#65A9FF]"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>

              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setProfileOpen(false);
                  }}
                  className="relative p-2 rounded-xl bg-[#142236] border border-[#293B50] text-[#A9B7C7] hover:text-[#F5F7FA]"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {alerts.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#F87171] text-[#091522] text-[10px] font-bold flex items-center justify-center">
                      {alerts.length}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#142236] border border-[#293B50] shadow-card p-3 z-40"
                    >
                      <div className="flex items-center justify-between px-1 pb-2 border-b border-[#293B50]">
                        <span className="text-xs font-semibold text-[#F5F7FA]">Smart Alerts</span>
                        <span className="text-[11px] text-[#A9B7C7]">{alerts.length} active</span>
                      </div>
                      <div className="mt-2 space-y-2 max-h-64 overflow-y-auto">
                        {alerts.length === 0 ? (
                          <p className="text-xs text-[#A9B7C7] py-4 text-center">
                            All budgets and spending patterns look healthy.
                          </p>
                        ) : (
                          alerts.map((a) => (
                            <div
                              key={a.id}
                              className="rounded-xl bg-[#192A3E] border border-[#293B50] p-2.5 text-xs"
                            >
                              <p
                                className={`font-semibold ${
                                  a.severity === 'danger'
                                    ? 'text-[#F87171]'
                                    : a.severity === 'warning'
                                    ? 'text-[#FBBF24]'
                                    : 'text-[#65A9FF]'
                                }`}
                              >
                                {a.title}
                              </p>
                              <p className="text-[#A9B7C7] mt-0.5 leading-snug">{a.message}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Add Expense CTA */}
              <button
                type="button"
                onClick={onOpenAddExpense}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#21C58E] hover:bg-[#1bb07e] text-[#091522] text-xs font-semibold transition-colors shadow-glowGreen"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Add Expense</span>
              </button>

              {/* Profile Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  className="flex items-center gap-2 rounded-xl bg-[#142236] border border-[#293B50] pl-2 pr-2.5 py-1.5 hover:bg-[#192A3E]"
                >
                  <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-[#21C58E] to-[#65A9FF] text-[#091522] font-bold text-xs flex items-center justify-center">
                    {user?.name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <span className="hidden sm:inline text-xs font-medium text-[#F5F7FA] max-w-[90px] truncate">
                    {user?.name}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#A9B7C7]" />
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#142236] border border-[#293B50] shadow-card p-2 z-40"
                    >
                      <div className="px-3 py-2 border-b border-[#293B50]">
                        <p className="text-xs font-semibold text-[#F5F7FA] truncate">{user?.name}</p>
                        <p className="text-[11px] text-[#A9B7C7] truncate">{user?.email}</p>
                        {user?.isDemo && (
                          <span className="inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded bg-[#21C58E]/15 text-[#21C58E] font-semibold">
                            DEMO ACCOUNT
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          onSelectTab('settings');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 mt-1 rounded-xl text-xs text-[#A9B7C7] hover:text-[#F5F7FA] hover:bg-[#192A3E]"
                      >
                        <Settings className="w-3.5 h-3.5" />
                        Settings
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          void logout();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[#F87171] hover:bg-[#F87171]/10"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign Out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>

        {/* Main View */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#142236]/95 backdrop-blur-md border-t border-[#293B50] px-2 py-1.5 grid grid-cols-5 gap-1">
          {[
            { id: 'overview' as NavTab, label: 'Home', icon: LayoutDashboard },
            { id: 'transactions' as NavTab, label: 'Activity', icon: ArrowLeftRight },
            { id: 'split' as NavTab, label: 'Split', icon: Split },
            { id: 'analytics' as NavTab, label: 'Charts', icon: BarChart3 },
            { id: 'assistant' as NavTab, label: 'AI', icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-medium ${
                  active ? 'text-[#21C58E] bg-[#192A3E]' : 'text-[#A9B7C7]'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
