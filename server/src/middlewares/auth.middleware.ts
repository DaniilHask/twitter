import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ApiError } from '../utils/ApiError.js';

export interface AuthUser {
  id: string;
  email?: string;
  username?: string;
  role?: string;
}

declare global {
  namespace Express {
    interface User extends AuthUser {}
  }
}

export interface AuthRequest extends Request {
  userId?: string;
  user?: AuthUser;
}

function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'dev-secret-change-in-production';
}

export function requireAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw ApiError.unauthorized('Authorization token is missing');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw ApiError.unauthorized('Invalid token format');
  }

  try {
    const payload = jwt.verify(token, getJwtSecret()) as jwt.JwtPayload & {
      id?: string;
      userId?: string;
      sub?: string;
      email?: string;
      username?: string;
      role?: string;
    };

    const userId = payload.id || payload.userId || payload.sub;
    if (!userId) {
      throw ApiError.unauthorized('Invalid token payload');
    }

    const resolvedId = String(userId);
    req.userId = resolvedId;
    req.user = {
      id: resolvedId,
      email: payload.email,
      username: payload.username,
      role: payload.role,
    };

    next();
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    throw ApiError.unauthorized('Invalid or expired token');
  }
}