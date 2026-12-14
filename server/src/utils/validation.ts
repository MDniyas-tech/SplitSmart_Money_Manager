import { z } from 'zod';
import {
  BUDGET_CATEGORIES,
  PAYMENT_METHODS,
  SPLIT_TYPES,
  TRANSACTION_CATEGORIES,
  TRANSACTION_TYPES,
} from '../types/domain.js';

export function sanitizeText(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

export function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d &&
    y >= 2000 &&
    y <= 2100
  );
}

const positiveCurrencyAmount = z
  .number({ invalid_type_error: 'Amount must be a valid number.' })
  .finite('Amount must be finite.')
  .positive('Amount must be greater than zero.')
  .max(100_000_000, 'Amount exceeds maximum allowed limit.')
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-4, {
    message: 'Amount cannot have more than 2 decimal places.',
  });

const nonNegativeCurrencyAmount = z
  .number({ invalid_type_error: 'Amount must be a valid number.' })
  .finite('Amount must be finite.')
  .min(0, 'Amount cannot be negative.')
  .max(100_000_000, 'Amount exceeds maximum allowed limit.')
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-4, {
    message: 'Amount cannot have more than 2 decimal places.',
  });

export const registerSchema = z.object({
  name: z.string().transform(sanitizeText).pipe(z.string().min(1, 'Name is required').max(120)),
  email: z.string().trim().toLowerCase().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const transactionCreateSchema = z.object({
  title: z.string().transform(sanitizeText).pipe(z.string().min(1, 'Title is required').max(160)),
  amount: positiveCurrencyAmount,
  category: z.enum(TRANSACTION_CATEGORIES),
  type: z.enum(TRANSACTION_TYPES),
  paymentMethod: z.enum(PAYMENT_METHODS).default('UPI'),
  transactionDate: z.string().refine(isValidIsoDate, { message: 'Valid YYYY-MM-DD date is required.' }),
  description: z.string().transform(sanitizeText).pipe(z.string().max(400)).optional().default(''),
  notes: z.string().transform(sanitizeText).pipe(z.string().max(600)).optional().default(''),
  isRecurring: z.boolean().optional().default(false),
});

export const transactionUpdateSchema = transactionCreateSchema.partial();

export const budgetUpsertSchema = z.object({
  category: z.enum(BUDGET_CATEGORIES),
  limitAmount: positiveCurrencyAmount,
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2000).max(2100),
});

export const budgetUpdateSchema = z.object({
  limitAmount: positiveCurrencyAmount,
});

export const groupCreateSchema = z.object({
  name: z.string().transform(sanitizeText).pipe(z.string().min(1, 'Group name is required').max(100)),
  description: z.string().transform(sanitizeText).pipe(z.string().max(300)).optional().default(''),
  members: z
    .array(
      z.object({
        name: z.string().transform(sanitizeText).pipe(z.string().min(1).max(100)),
        email: z.string().trim().toLowerCase().email().optional().or(z.literal('')),
      })
    )
    .optional()
    .default([]),
});

export const groupMemberAddSchema = z.object({
  name: z.string().transform(sanitizeText).pipe(z.string().min(1, 'Member name is required').max(100)),
  email: z.string().trim().toLowerCase().email().optional().or(z.literal('')),
});

export const groupExpenseCreateSchema = z.object({
  title: z.string().transform(sanitizeText).pipe(z.string().min(1, 'Expense title is required').max(160)),
  totalAmount: positiveCurrencyAmount,
  paidByMemberId: z.string().min(1, 'Payer is required'),
  splitType: z.enum(SPLIT_TYPES),
  expenseDate: z.string().refine(isValidIsoDate, { message: 'Valid YYYY-MM-DD date is required.' }),
  notes: z.string().transform(sanitizeText).pipe(z.string().max(400)).optional().default(''),
  participantMemberIds: z.array(z.string().min(1)).optional(),
  customSplits: z
    .array(
      z.object({
        memberId: z.string().min(1),
        amount: nonNegativeCurrencyAmount,
      })
    )
    .optional(),
  percentageSplits: z
    .array(
      z.object({
        memberId: z.string().min(1),
        percentage: z.number().finite().min(0).max(100),
      })
    )
    .optional(),
});

export const settlementCreateSchema = z.object({
  payerMemberId: z.string().min(1, 'Payer is required'),
  receiverMemberId: z.string().min(1, 'Receiver is required'),
  amount: positiveCurrencyAmount,
  notes: z.string().transform(sanitizeText).pipe(z.string().max(300)).optional().default(''),
});

export const aiChatSchema = z.object({
  question: z.string().transform(sanitizeText).pipe(z.string().min(1, 'Question cannot be empty').max(800)),
  month: z.number().int().min(1).max(12).optional(),
  year: z.number().int().min(2000).max(2100).optional(),
});
