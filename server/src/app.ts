import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { env, isAiConfigured, isSupabaseConfigured } from './config/env.js';
import { aiRouter } from './routes/aiRoutes.js';
import { authRouter } from './routes/authRoutes.js';
import { financeRouter } from './routes/financeRoutes.js';
import { groupRouter } from './routes/groupRoutes.js';
import { AppError } from './types/domain.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientUrl.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'split-smart-api',
      storageMode: isSupabaseConfigured() ? 'supabase' : 'local-persistent',
      aiMode: isAiConfigured() ? 'gemini' : 'deterministic',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api', financeRouter);
  app.use('/api/groups', groupRouter);
  app.use('/api/ai', aiRouter);

  app.use((_req, _res, next) => {
    next(new AppError('API endpoint not found.', 404, 'ROUTE_NOT_FOUND'));
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: err.message,
        code: err.code,
      });
      return;
    }

    console.error('Unhandled server error:', err);
    res.status(500).json({
      error: 'An unexpected server error occurred.',
      code: 'INTERNAL_SERVER_ERROR',
    });
  });

  return app;
}
