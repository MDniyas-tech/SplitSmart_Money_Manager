import React from 'react';
import { CheckCircle2, Database, KeyRound, RefreshCw, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CurrencyCode } from '../types';

interface SettingsPageProps {
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  onResetDemo: () => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  currency,
  onCurrencyChange,
  onResetDemo,
}) => {
  const { user, runtime, logout } = useAuth();

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold text-[#F5F7FA]">Settings & Integrations</h1>
        <p className="text-xs text-[#A9B7C7]">
          Manage your profile, display currency, demo workspace, and backend service status.
        </p>
      </div>

      {/* Account Card */}
      <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-6 space-y-4 shadow-card">
        <h2 className="text-sm font-semibold text-[#F5F7FA]">Account Profile</h2>
        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl bg-[#101B2D] border border-[#293B50] p-3.5">
            <span className="text-[#A9B7C7]">Name</span>
            <p className="text-sm font-semibold text-[#F5F7FA] mt-0.5">{user?.name}</p>
          </div>
          <div className="rounded-xl bg-[#101B2D] border border-[#293B50] p-3.5">
            <span className="text-[#A9B7C7]">Email</span>
            <p className="text-sm font-semibold text-[#F5F7FA] mt-0.5">{user?.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div>
            <label className="block text-xs font-medium text-[#A9B7C7] mb-1">
              Display Currency Symbol
            </label>
            <select
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2 text-xs text-[#F5F7FA]"
            >
              <option value="INR">Indian Rupee (₹ INR)</option>
              <option value="USD">US Dollar ($ USD)</option>
              <option value="EUR">Euro (€ EUR)</option>
              <option value="GBP">British Pound (£ GBP)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {user?.isDemo && (
              <button
                type="button"
                onClick={() => void onResetDemo()}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#101B2D] hover:bg-[#142236] border border-[#21C58E]/40 text-xs font-medium text-[#21C58E]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset Demo Data
              </button>
            )}
            <button
              type="button"
              onClick={() => void logout()}
              className="px-4 py-2 rounded-xl bg-[#F87171]/15 hover:bg-[#F87171]/25 border border-[#F87171]/40 text-xs font-semibold text-[#F87171]"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>

      {/* Backend Integration Status */}
      <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-6 space-y-4 shadow-card">
        <h2 className="text-sm font-semibold text-[#F5F7FA]">System & Integration Status</h2>
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-[#101B2D] border border-[#293B50] p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-[#65A9FF] font-semibold">
              <Database className="w-4 h-4" />
              Database
            </div>
            <p className="text-[#F5F7FA] font-medium">
              {runtime.supabaseEnabled ? 'Supabase PostgreSQL' : 'Local Persistent JSON Store'}
            </p>
            <p className="text-[11px] text-[#A9B7C7]">
              {runtime.supabaseEnabled
                ? 'Connected via server-side Supabase client + RLS schema.'
                : 'Add SUPABASE_URL, SUPABASE_ANON_KEY & SUPABASE_SERVICE_ROLE_KEY in .env.'}
            </p>
          </div>

          <div className="rounded-xl bg-[#101B2D] border border-[#293B50] p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-[#21C58E] font-semibold">
              <Shield className="w-4 h-4" />
              Authentication
            </div>
            <p className="text-[#F5F7FA] font-medium">
              {user?.isDemo
                ? 'Signed Demo Session'
                : runtime.supabaseEnabled
                ? 'Supabase Auth (JWT)'
                : 'Local HMAC-SHA256 Auth'}
            </p>
            <p className="text-[11px] text-[#A9B7C7]">
              Strict server-side ownership & group membership authorization active.
            </p>
          </div>

          <div className="rounded-xl bg-[#101B2D] border border-[#293B50] p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-[#A78BFA] font-semibold">
              <KeyRound className="w-4 h-4" />
              AI Assistant
            </div>
            <p className="text-[#F5F7FA] font-medium">
              {runtime.aiConfigured ? 'Gemini API Connected' : 'Deterministic Engine Active'}
            </p>
            <p className="text-[11px] text-[#A9B7C7]">
              {runtime.aiConfigured
                ? 'Server-side Gemini LLM grounded in user financial snapshot.'
                : 'Set GEMINI_API_KEY in root .env to enable Gemini LLM responses.'}
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-[#101B2D]/70 border border-[#293B50] p-4 text-xs text-[#A9B7C7] space-y-1.5">
          <p className="font-semibold text-[#F5F7FA] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#21C58E]" />
            Security Guarantee
          </p>
          <p>
            All API keys (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `AUTH_SECRET`) remain strictly on the Node.js Express backend and are never bundled into frontend code.
          </p>
        </div>
      </div>
    </div>
  );
};
