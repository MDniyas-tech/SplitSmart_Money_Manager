import { Router } from 'express';
import { isAiConfigured, isSupabaseConfigured } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { localDemoStore } from '../repositories/index.js';
import { AppError } from '../types/domain.js';
import { loginSchema, registerSchema } from '../utils/validation.js';

export const authRouter = Router();

authRouter.get('/config', (_req, res) => {
  res.json({
    supabaseEnabled: isSupabaseConfigured(),
    aiConfigured: isAiConfigured(),
    storageMode: isSupabaseConfigured() ? 'supabase' : 'local',
  });
});

authRouter.post('/register', async (req, res, next) => {
  try {
    if (isSupabaseConfigured()) {
      throw new AppError(
        'Use Supabase client authentication when Supabase is configured.',
        400,
        'USE_SUPABASE_AUTH'
      );
    }
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid input.', 400, 'VALIDATION_ERROR');
    }
    const result = await localDemoStore.registerLocalUser(
      parsed.data.name,
      parsed.data.email,
      parsed.data.password
    );
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    if (isSupabaseConfigured()) {
      throw new AppError(
        'Use Supabase client authentication when Supabase is configured.',
        400,
        'USE_SUPABASE_AUTH'
      );
    }
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid credentials.', 400, 'VALIDATION_ERROR');
    }
    const result = await localDemoStore.loginLocalUser(parsed.data.email, parsed.data.password);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/demo', async (_req, res, next) => {
  try {
    const result = await localDemoStore.getOrCreateDemoSession();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/demo/reset', requireAuth, async (req, res, next) => {
  try {
    if (!req.user?.isDemo) {
      throw new AppError('Demo reset is only available in Demo Mode.', 403, 'FORBIDDEN');
    }
    await localDemoStore.resetDemoUser();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({
    user: req.user,
    supabaseEnabled: isSupabaseConfigured(),
    aiConfigured: isAiConfigured(),
    storageMode: req.user?.isDemo ? 'demo-local' : isSupabaseConfigured() ? 'supabase' : 'local',
  });
});
