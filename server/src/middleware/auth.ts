import { NextFunction, Request, Response } from 'express';
import { localDemoStore, supabaseStore } from '../repositories/index.js';
import { AppError, User } from '../types/domain.js';
import { verifyLocalToken } from '../utils/auth.js';

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication token missing.', 401, 'UNAUTHORIZED');
    }

    // 1. Check signed local/demo session token
    const localPayload = verifyLocalToken(token);
    if (localPayload) {
      const user = await localDemoStore.getUserById(localPayload.sub);
      if (!user) {
        throw new AppError('Session user no longer exists.', 401, 'UNAUTHORIZED');
      }
      req.user = user;
      return next();
    }

    // 2. Check Supabase Auth JWT if configured
    if (supabaseStore) {
      const supaUser = await supabaseStore.verifyAccessToken(token);
      if (supaUser) {
        req.user = supaUser;
        return next();
      }
    }

    throw new AppError('Invalid or expired authentication token.', 401, 'INVALID_TOKEN');
  } catch (err) {
    next(err);
  }
}
