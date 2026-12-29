import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AppDataSource } from "../config/data-source.js";
import { User } from "../entities/User.js";
import { getJwtSecret } from "../modules/auth/auth.service.js";
import { ApiError } from "../utils/ApiError.js";

export interface AuthUser {
  id: string;
  email?: string;
  username?: string;
  role?: string;
  emailVerified?: boolean;
  tokenVersion?: number;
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

export async function requireAuth(
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    next(ApiError.unauthorized("Authorization token is missing"));
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next(ApiError.unauthorized("Invalid token format"));
    return;
  }

  try {
    const payload = jwt.verify(token, getJwtSecret()) as jwt.JwtPayload & {
      id?: string;
      userId?: string;
      sub?: string;
      tv?: number;
      email?: string;
      username?: string;
      role?: string;
    };

    const userId = payload.id || payload.userId || payload.sub;
    if (!userId) {
      next(ApiError.unauthorized("Invalid token payload"));
      return;
    }

    const resolvedId = String(userId);
    const userRepo = AppDataSource.getRepository(User);
    const dbUser = await userRepo.findOne({
      where: { id: resolvedId },
      select: {
        id: true,
        email: true,
        username: true,
        emailVerified: true,
        tokenVersion: true,
      },
    });

    if (!dbUser) {
      next(ApiError.unauthorized("User not found"));
      return;
    }

    const tokenVersion = typeof payload.tv === "number" ? payload.tv : 0;
    if (tokenVersion !== dbUser.tokenVersion) {
      next(ApiError.unauthorized("Token has been revoked"));
      return;
    }

    req.userId = dbUser.id;
    req.user = {
      id: dbUser.id,
      email: dbUser.email,
      username: dbUser.username,
      role: payload.role,
      emailVerified: dbUser.emailVerified,
      tokenVersion: dbUser.tokenVersion,
    };

    next();
  } catch (err) {
    if (err instanceof ApiError) {
      next(err);
      return;
    }
    next(ApiError.unauthorized("Invalid or expired token"));
  }
}

export function requireVerifiedEmail(
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
) {
  if (!req.user?.emailVerified) {
    next(
      ApiError.forbidden(
        "Please verify your email address to perform this action",
      ),
    );
    return;
  }
  next();
}
