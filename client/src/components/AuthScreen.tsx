import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BrandLogo } from './BrandLogo';

export const AuthScreen: React.FC = () => {
  const { login, register, loginWithGoogle, enterDemoMode, runtime, authError } = useAuth();
  const { showToast } = useToast();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
        showToast('Welcome back to Split Smart!', 'success');
      } else {
        if (!name.trim()) {
          setErrorMsg('Please enter your full name.');
          setSubmitting(false);
          return;
        }
        await register(name.trim(), email.trim(), password);
        showToast('Account created! Welcome to Split Smart.', 'success');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setErrorMsg(null);
    setDemoLoading(true);
    try {
      await enterDemoMode();
      showToast('Loaded sample Demo Mode experience.', 'info');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start demo.');
    } finally {
      setDemoLoading(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    try {
      await loginWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google login unavailable.');
    }
  };

  return (
    <div className="min-h-screen bg-[#101B2D] text-[#F5F7FA] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Ambient subtle gradient backdrops */}
      <div
        className="pointer-events-none absolute -top-40 -left-32 w-[480px] h-[480px] rounded-full opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #21C58E 0%, transparent 70%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-44 -right-32 w-[520px] h-[520px] rounded-full opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #65A9FF 0%, transparent 70%)' }}
      />

      <div className="relative z-10 w-full max-w-5xl grid lg:grid-cols-12 gap-8 items-center">
        {/* Left Brand Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="lg:col-span-6 space-y-6"
        >
          <BrandLogo size="lg" showTagline />
          <div className="space-y-3">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-[#192A3E] border border-[#293B50] text-[#21C58E]">
              <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
              Personal Finance + Smart Group Splitting
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-[#F5F7FA]">
              Clarity over every rupee, <span className="text-[#21C58E]">fairness</span> in every split.
            </h1>
            <p className="text-[#A9B7C7] text-sm sm:text-base leading-relaxed max-w-lg">
              Manage daily spending, track monthly category budgets, split group bills down to exact paise, and ask Smart Assistant real questions grounded in your actual ledger.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            {[
              {
                icon: ShieldCheck,
                color: '#21C58E',
                title: 'Exact Paise Ledger',
                desc: 'Zero rounding drift on equal, custom & % splits.',
              },
              {
                icon: Users,
                color: '#65A9FF',
                title: 'Minimum Transfers',
                desc: 'Smart settlement engine simplifies group debts.',
              },
              {
                icon: Sparkles,
                color: '#A78BFA',
                title: 'Smart Assistant',
                desc: 'Grounded insights from your actual transactions.',
              },
              {
                icon: CheckCircle2,
                color: '#21C58E',
                title: 'Budget Alerts',
                desc: 'Live category utilization warnings & CSV exports.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl bg-[#142236]/80 border border-[#293B50] p-3.5 flex items-start gap-3"
              >
                <item.icon className="w-4 h-4 shrink-0 mt-0.5" style={{ color: item.color }} />
                <div>
                  <p className="text-xs font-semibold text-[#F5F7FA]">{item.title}</p>
                  <p className="text-xs text-[#A9B7C7] mt-0.5 leading-snug">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right Auth Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.08 }}
          className="lg:col-span-6"
        >
          <div className="rounded-2xl bg-[#142236]/95 border border-[#293B50] shadow-card p-6 sm:p-8 backdrop-blur-md">
            <div className="flex items-center justify-between gap-3 mb-6">
              <div>
                <h2 className="text-xl font-semibold text-[#F5F7FA]">
                  {mode === 'login' ? 'Sign in to your account' : 'Create your account'}
                </h2>
                <p className="text-xs text-[#A9B7C7] mt-1">
                  {runtime.supabaseEnabled
                    ? 'Connected to Supabase Auth & PostgreSQL'
                    : 'Running in Local Persistent Mode (or explore Demo Mode)'}
                </p>
              </div>
              <div className="flex rounded-lg bg-[#101B2D] p-1 border border-[#293B50]">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    mode === 'login' ? 'bg-[#192A3E] text-[#F5F7FA]' : 'text-[#A9B7C7] hover:text-[#F5F7FA]'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg(null);
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    mode === 'register' ? 'bg-[#192A3E] text-[#F5F7FA]' : 'text-[#A9B7C7] hover:text-[#F5F7FA]'
                  }`}
                >
                  Sign Up
                </button>
              </div>
            </div>

            {(errorMsg || authError) && (
              <div className="mb-4 rounded-xl bg-[#F87171]/10 border border-[#F87171]/40 px-3.5 py-2.5 text-xs text-[#F87171]">
                {errorMsg || authError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-[#A9B7C7] mb-1.5">Full Name</label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#73859B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Niyas Rahman"
                      required
                      className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] pl-10 pr-3.5 py-2.5 text-sm text-[#F5F7FA] placeholder-[#73859B] focus:outline-none focus:border-[#21C58E]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#A9B7C7] mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#73859B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] pl-10 pr-3.5 py-2.5 text-sm text-[#F5F7FA] placeholder-[#73859B] focus:outline-none focus:border-[#21C58E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A9B7C7] mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#73859B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    minLength={6}
                    required
                    className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] pl-10 pr-10 py-2.5 text-sm text-[#F5F7FA] placeholder-[#73859B] focus:outline-none focus:border-[#21C58E]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#73859B] hover:text-[#F5F7FA]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#21C58E] hover:bg-[#1bb07e] text-[#091522] font-semibold py-2.5 text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting
                  ? 'Authenticating...'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#293B50]" />
              <span className="text-[11px] uppercase tracking-wider text-[#73859B]">or</span>
              <div className="h-px flex-1 bg-[#293B50]" />
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleDemo}
                disabled={demoLoading}
                className="w-full rounded-xl bg-[#192A3E] hover:bg-[#1F334B] border border-[#21C58E]/40 text-[#F5F7FA] font-medium py-2.5 px-4 text-sm transition-colors flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#21C58E]" />
                  {demoLoading ? 'Preparing Demo Workspace...' : 'Explore Live Demo Account'}
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#21C58E]/15 text-[#21C58E] font-semibold">
                  Sample Data
                </span>
              </button>

              <button
                type="button"
                onClick={handleGoogle}
                className="w-full rounded-xl bg-[#101B2D] hover:bg-[#192A3E] border border-[#293B50] text-[#A9B7C7] hover:text-[#F5F7FA] font-medium py-2.5 px-4 text-sm transition-colors flex items-center justify-center gap-2"
              >
                <span>Continue with Google</span>
                {!runtime.supabaseEnabled && (
                  <span className="text-[10px] text-[#73859B]">(Requires Supabase OAuth)</span>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
