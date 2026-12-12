import { type NextFunction, type Request, type Response } from 'express';
import jwt from 'jsonwebtoken';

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

export type AuthRequest = Request;

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Authorization token is missing' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ message: 'Authorization token is empty' });
    return;
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET) as jwt.JwtPayload & {
      id?: string;
      userId?: string;
      sub?: string;
      email?: string;
      username?: string;
      role?: string;
    };

    const userId = payload.id || payload.userId || payload.sub;
    if (!userId) {
      res.status(401).json({ message: 'Invalid token payload' });
      return;
    }

    req.user = {
      id: String(userId),
      email: payload.email,
      username: payload.username,
      role: payload.role,
    };

    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}
