import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Bot, CheckCircle2, Send, Sparkles, User } from 'lucide-react';
import { AiInsightsResponse, BudgetCategory, CurrencyCode } from '../types';
import { formatCurrency, getMonthLabel } from '../utils/format';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  meta?: string;
}

interface AssistantPageProps {
  insights: AiInsightsResponse | null;
  loading: boolean;
  currency: CurrencyCode;
  month: number;
  year: number;
  onAskQuestion: (question: string) => Promise<{
    answer: string;
    modelLabel: string;
    disclaimer?: string;
  }>;
  onApplyBudgetRecommendation: (category: BudgetCategory, limitAmount: number) => Promise<void>;
}

const SUGGESTED_PROMPTS = [
  'How much did I spend this month?',
  'What is my highest expense category?',
  'How much did I spend on food?',
  'Compare this month with last month.',
  'How much money do I have remaining?',
  'Which expenses increased this month?',
];

export const AssistantPage: React.FC<AssistantPageProps> = ({
  insights,
  loading,
  currency,
  month,
  year,
  onAskQuestion,
  onApplyBudgetRecommendation,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! I am Smart Assistant. Ask me anything about your expenses, category budgets, month-over-month trends, or group balances—every answer is grounded strictly in your actual ledger.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const sendPrompt = async (question: string) => {
    const clean = question.trim();
    if (!clean || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await onAskQuestion(clean);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          meta: res.disclaimer ? `${res.modelLabel} · ${res.disclaimer}` : res.modelLabel,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to answer right now.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#A78BFA]" />
            <h1 className="text-xl font-bold text-[#F5F7FA]">Smart Assistant</h1>
          </div>
          <p className="text-xs text-[#A9B7C7] mt-0.5">
            Grounded AI financial analysis for {getMonthLabel(month, year)} — zero fabricated numbers, no investment advice.
          </p>
        </div>

        {insights && (
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${
              insights.mode === 'gemini'
                ? 'bg-[#A78BFA]/15 border-[#A78BFA]/40 text-[#A78BFA]'
                : 'bg-[#192A3E] border-[#293B50] text-[#A9B7C7]'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            {insights.modelLabel}
          </span>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Chat Interface */}
        <div className="lg:col-span-7 rounded-2xl bg-[#192A3E] border border-[#293B50] shadow-card flex flex-col h-[560px]">
          <div className="p-4 border-b border-[#293B50] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#F5F7FA]">Natural Language Financial Chat</span>
            <span className="text-[11px] text-[#A9B7C7]">Period: {getMonthLabel(month, year)}</span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-xl bg-[#A78BFA]/20 border border-[#A78BFA]/40 text-[#A78BFA] flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#21C58E] text-[#091522] font-medium'
                      : 'bg-[#101B2D] border border-[#293B50] text-[#F5F7FA]'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.text}</p>
                  {m.meta && <p className="text-[10px] text-[#73859B] mt-2">{m.meta}</p>}
                </div>
                {m.role === 'user' && (
                  <div className="w-7 h-7 rounded-xl bg-[#21C58E]/20 border border-[#21C58E]/40 text-[#21C58E] flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </motion.div>
            ))}
            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#A9B7C7] pl-10">
                <span className="w-2 h-2 rounded-full bg-[#A78BFA] animate-pulse" />
                Analyzing your verified ledger...
              </div>
            )}
          </div>

          {/* Suggested Prompts */}
          <div className="px-4 py-2 border-t border-[#293B50] flex gap-1.5 overflow-x-auto">
            {SUGGESTED_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => void sendPrompt(p)}
                className="shrink-0 px-3 py-1.5 rounded-full bg-[#101B2D] hover:bg-[#142236] border border-[#293B50] text-[11px] text-[#A9B7C7] hover:text-[#F5F7FA] transition-colors"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendPrompt(input);
            }}
            className="p-3 border-t border-[#293B50] flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about spending, budgets, comparisons, or group splits..."
              className="flex-1 rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2.5 text-xs sm:text-sm text-[#F5F7FA] placeholder-[#73859B] focus:outline-none focus:border-[#A78BFA]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="px-4 py-2.5 rounded-xl bg-[#A78BFA] hover:bg-[#9575f7] text-[#091522] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              Ask
            </button>
          </form>
        </div>

        {/* Right: Monthly Summary, Smart Alerts & Budget Recommendations */}
        <div className="lg:col-span-5 space-y-5">
          {loading || !insights ? (
            <div className="h-96 rounded-2xl bg-[#192A3E] animate-pulse" />
          ) : (
            <>
              {/* Monthly Summary */}
              <div className="rounded-2xl bg-[#192A3E] border border-[#A78BFA]/35 p-5 shadow-card space-y-3">
                <h2 className="text-sm font-semibold text-[#F5F7FA]">Monthly Financial Summary</h2>
                <p className="text-xs text-[#A9B7C7] leading-relaxed">{insights.summary}</p>
                {insights.highlights.length > 0 && (
                  <ul className="space-y-1.5 pt-1">
                    {insights.highlights.map((h, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-[#F5F7FA]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#21C58E] shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Smart Alerts */}
              <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card space-y-3">
                <h2 className="text-sm font-semibold text-[#F5F7FA]">Smart Alerts</h2>
                {insights.alerts.length === 0 ? (
                  <p className="text-xs text-[#A9B7C7]">
                    No unusual spending spikes or budget alerts right now.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {insights.alerts.map((a, i) => (
                      <div
                        key={i}
                        className="rounded-xl bg-[#101B2D] border border-[#293B50] p-3 flex items-start gap-2.5 text-xs"
                      >
                        <AlertTriangle
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            a.severity === 'danger'
                              ? 'text-[#F87171]'
                              : a.severity === 'warning'
                              ? 'text-[#FBBF24]'
                              : 'text-[#65A9FF]'
                          }`}
                        />
                        <div>
                          <p className="font-semibold text-[#F5F7FA]">{a.title}</p>
                          <p className="text-[#A9B7C7] mt-0.5">{a.message}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Budget Recommendations */}
              <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card space-y-3">
                <h2 className="text-sm font-semibold text-[#F5F7FA]">
                  Recommended Category Budgets
                </h2>
                {insights.budgetRecommendations.length === 0 ? (
                  <p className="text-xs text-[#A9B7C7]">
                    Record more expenses to generate historical budget suggestions.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {insights.budgetRecommendations.map((rec) => (
                      <div
                        key={rec.category}
                        className="rounded-xl bg-[#101B2D] border border-[#293B50] p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F5F7FA]">
                            {rec.category} ·{' '}
                            <span className="text-[#21C58E] tabular-nums">
                              {formatCurrency(rec.recommendedLimit, currency)}
                            </span>
                          </p>
                          <p className="text-[11px] text-[#A9B7C7] mt-0.5">{rec.reason}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void onApplyBudgetRecommendation(
                              rec.category as BudgetCategory,
                              rec.recommendedLimit
                            )
                          }
                          className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#21C58E]/15 hover:bg-[#21C58E]/25 border border-[#21C58E]/40 text-[11px] font-semibold text-[#21C58E]"
                        >
                          Apply
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
