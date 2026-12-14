import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getStoreForUser } from '../repositories/index.js';
import { answerAiChat, generateAiInsights } from '../services/aiAssistantService.js';
import { AppError } from '../types/domain.js';
import { aiChatSchema } from '../utils/validation.js';

export const aiRouter = Router();

aiRouter.use(requireAuth);

aiRouter.get('/insights', async (req, res, next) => {
  try {
    const user = req.user!;
    const now = new Date();
    const month = req.query.month ? Number(req.query.month) : now.getUTCMonth() + 1;
    const year = req.query.year ? Number(req.query.year) : now.getUTCFullYear();
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new AppError('Invalid month.', 400, 'INVALID_MONTH');
    }

    const store = getStoreForUser(Boolean(user.isDemo));
    const [transactions, budgets, groups] = await Promise.all([
      store.listTransactions(user.id),
      store.listBudgets(user.id, month, year),
      store.listGroupsForUser(user.id),
    ]);

    const insights = await generateAiInsights(user, transactions, budgets, groups, month, year);
    res.json(insights);
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/chat', async (req, res, next) => {
  try {
    const user = req.user!;
    const parsed = aiChatSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid chat prompt.', 400, 'VALIDATION_ERROR');
    }

    const now = new Date();
    const month = parsed.data.month ?? now.getUTCMonth() + 1;
    const year = parsed.data.year ?? now.getUTCFullYear();

    const store = getStoreForUser(Boolean(user.isDemo));
    const [transactions, budgets, groups] = await Promise.all([
      store.listTransactions(user.id),
      store.listBudgets(user.id, month, year),
      store.listGroupsForUser(user.id),
    ]);

    const reply = await answerAiChat(
      user,
      transactions,
      budgets,
      groups,
      parsed.data.question,
      month,
      year
    );
    res.json(reply);
  } catch (err) {
    next(err);
  }
});
