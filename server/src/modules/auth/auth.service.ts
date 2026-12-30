import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { AppDataSource } from "../../config/data-source.js";
import { User } from "../../entities/User.js";
import { ApiError } from "../../utils/ApiError.js";
import { disconnectUserSockets } from "../../socket.js";
import type { RegisterDto, LoginDto } from "./auth.schema.js";
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
} from "../../providers/mail.provider.js";

const UNVERIFIED_TTL_MS = 24 * 60 * 60 * 1000;
const VERIFY_TOKEN_EXPIRES_IN = "1h";

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 16) {
    throw new Error("JWT_SECRET is missing or too short (min 16 chars)");
  }
  return secret;
}

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.trim().length < 16) {
    throw new Error("SESSION_SECRET is missing or too short (min 16 chars)");
  }
  return secret;
}

function hashResetToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function isExpiredUnverified(user: User): boolean {
  if (user.emailVerified) return false;
  const createdTime = user.createdAt ? new Date(user.createdAt).getTime() : 0;
  return createdTime > 0 && Date.now() - createdTime > UNVERIFIED_TTL_MS;
}

export class AuthService {
  private userRepo = AppDataSource.getRepository(User);

  public signAuthToken(
    userId: string,
    tokenVersion: number,
    rememberMe = false,
  ): string {
    const expiresIn = rememberMe ? "30d" : "7d";
    return jwt.sign({ sub: userId, tv: tokenVersion }, getJwtSecret(), {
      expiresIn,
    });
  }

  private signVerifyToken(userId: string, tokenVersion: number): string {
    return jwt.sign(
      { sub: userId, purpose: "verify", tv: tokenVersion },
      getJwtSecret(),
      { expiresIn: VERIFY_TOKEN_EXPIRES_IN },
    );
  }

  async register(dto: RegisterDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const normalizedUsername = dto.username.trim().toLowerCase();

    const existingEmail = await this.userRepo.findOneBy({
      email: normalizedEmail,
    });
    if (existingEmail) {
      if (isExpiredUnverified(existingEmail)) {
        await this.userRepo.remove(existingEmail);
      } else {
        throw ApiError.badRequest("User with this email already exists");
      }
    }

    const existingUsername = await this.userRepo.findOneBy({
      username: normalizedUsername,
    });
    if (existingUsername) {
      if (isExpiredUnverified(existingUsername)) {
        await this.userRepo.remove(existingUsername);
      } else {
        throw ApiError.badRequest("This username is already taken");
      }
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = this.userRepo.create({
      email: normalizedEmail,
      username: normalizedUsername,
      displayName: dto.displayName.trim(),
      passwordHash,
      tokenVersion: 0,
      emailVerified: false,
    });

    await this.userRepo.save(user);

    const verifyToken = this.signVerifyToken(user.id, user.tokenVersion);

    try {
      await sendVerificationEmail(user.email, verifyToken);
    } catch (err) {
      console.error("Failed to send verification email:", err);
    }

    const {
      passwordHash: _,
      passwordResetTokenHash: __,
      passwordResetExpiresAt: ___,
      ...safeUser
    } = user;

    return {
      user: safeUser,
      requiresEmailVerification: true,
      message:
        "Registration successful. Please check your email to verify your account.",
    };
  }

  async login(dto: LoginDto) {
    const identifier = dto.login.trim().toLowerCase();

    const user = await this.userRepo
      .createQueryBuilder("user")
      .addSelect("user.passwordHash")
      .where("user.email = :identifier OR user.username = :identifier", {
        identifier,
      })
      .getOne();

    if (!user || !user.passwordHash) {
      throw ApiError.unauthorized("Invalid username or password");
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw ApiError.unauthorized("Invalid username or password");
    }

    if (!user.emailVerified) {
      throw ApiError.forbidden(
        "Please verify your email address before signing in.",
      );
    }

    const token = this.signAuthToken(
      user.id,
      user.tokenVersion,
      dto.rememberMe,
    );
    const {
      passwordHash: _,
      passwordResetTokenHash: __,
      passwordResetExpiresAt: ___,
      ...safeUser
    } = user;

    return { user: safeUser, token };
  }

  async getMe(userId: string) {
    const user = await this.userRepo.findOneBy({ id: userId });
    if (!user) {
      throw ApiError.notFound("User not found");
    }
    return user;
  }

  async verifyEmail(token: string) {
    try {
      const payload = jwt.verify(token, getJwtSecret()) as {
        sub: string;
        purpose?: string;
        tv?: number;
      };
      if (payload.purpose !== "verify" || typeof payload.tv !== "number") {
        throw ApiError.badRequest("Invalid verification token");
      }

      const user = await this.userRepo.findOneBy({ id: payload.sub });
      if (!user) {
        throw ApiError.notFound("User not found");
      }

      if (payload.tv !== user.tokenVersion) {
        throw ApiError.badRequest("Verification link is no longer valid");
      }

      if (user.emailVerified) {
        throw ApiError.badRequest("Verification link has already been used");
      }

      user.emailVerified = true;
      user.tokenVersion += 1;
      await this.userRepo.save(user);

      return {
        verified: true,
        message:
          "Email successfully verified. Please sign in with your password.",
      };
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw ApiError.badRequest("Invalid or expired verification link");
    }
  }

  async resendVerificationEmail(email: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.userRepo.findOneBy({ email: normalizedEmail });

    if (user && !user.emailVerified) {
      const verifyToken = this.signVerifyToken(user.id, user.tokenVersion);

      try {
        await sendVerificationEmail(user.email, verifyToken);
      } catch (err) {
        console.error("Failed to resend verification email:", err);
      }
    }

    return {
      message:
        "If the account exists and is unverified, a new verification email has been sent.",
    };
  }

  async forgotPassword(email: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.userRepo.findOneBy({ email: normalizedEmail });

    if (user) {
      const rawResetToken = crypto.randomBytes(32).toString("hex");
      user.passwordResetTokenHash = hashResetToken(rawResetToken);
      user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await this.userRepo.save(user);

      try {
        await sendPasswordResetEmail(user.email, rawResetToken);
      } catch (err) {
        console.error("Failed to send password reset email:", err);
      }
    }

    return {
      message:
        "If the account exists, instructions have been sent to your email",
    };
  }

  async resetPassword(token: string, newPassword: string) {
    const trimmedToken = token.trim();
    if (!trimmedToken) {
      throw ApiError.badRequest("Invalid or expired reset token");
    }

    const tokenHash = hashResetToken(trimmedToken);
    const passwordHash = await bcrypt.hash(newPassword, 10);

    const userId = await AppDataSource.transaction(async (manager) => {
      const repo = manager.getRepository(User);

      const user = await repo
        .createQueryBuilder("user")
        .setLock("pessimistic_write")
        .addSelect("user.passwordResetTokenHash")
        .addSelect("user.passwordResetExpiresAt")
        .where("user.passwordResetTokenHash = :tokenHash", { tokenHash })
        .getOne();

      if (
        !user ||
        !user.passwordResetExpiresAt ||
        user.passwordResetExpiresAt.getTime() <= Date.now()
      ) {
        throw ApiError.badRequest("Invalid or expired reset token");
      }

      const updated = await repo
        .createQueryBuilder()
        .update(User)
        .set({
          passwordHash,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
          tokenVersion: () => '"tokenVersion" + 1',
        })
        .where('id = :id AND "passwordResetTokenHash" = :tokenHash', {
          id: user.id,
          tokenHash,
        })
        .execute();

      if (!updated.affected) {
        throw ApiError.badRequest("Invalid or expired reset token");
      }

      return user.id;
    });

    disconnectUserSockets(userId);

    return { message: "Password successfully updated" };
  }
}