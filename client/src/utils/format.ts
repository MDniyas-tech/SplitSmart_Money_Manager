import { CurrencyCode } from '../types';

const CURRENCY_LOCALES: Record<CurrencyCode, { locale: string; symbol: string }> = {
  INR: { locale: 'en-IN', symbol: '₹' },
  USD: { locale: 'en-US', symbol: '$' },
  EUR: { locale: 'de-DE', symbol: '€' },
  GBP: { locale: 'en-GB', symbol: '£' },
};

export function formatCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
  const cfg = CURRENCY_LOCALES[currency] ?? CURRENCY_LOCALES.INR;
  const formatted = new Intl.NumberFormat(cfg.locale, {
    minimumFractionDigits: Math.abs(amount % 1) > 0.001 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount));
  const sign = amount < 0 ? '-' : '';
  return `${sign}${cfg.symbol}${formatted}`;
}

export function formatCurrencyPrecise(amount: number, currency: CurrencyCode = 'INR'): string {
  const cfg = CURRENCY_LOCALES[currency] ?? CURRENCY_LOCALES.INR;
  const formatted = new Intl.NumberFormat(cfg.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount));
  const sign = amount < 0 ? '-' : '';
  return `${sign}${cfg.symbol}${formatted}`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getMonthLabel(month: number, year: number): string {
  const dt = new Date(Date.UTC(year, month - 1, 1));
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export const CATEGORY_COLORS: Record<string, string> = {
  Food: '#21C58E',
  Shopping: '#65A9FF',
  Transport: '#38BDF8',
  Education: '#A78BFA',
  Entertainment: '#F472B6',
  Health: '#34D399',
  Bills: '#FBBF24',
  Travel: '#FB923C',
  Salary: '#21C58E',
  Freelance: '#65A9FF',
  Other: '#94A3B8',
};
