import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { AppDataSource } from "../../config/data-source.js";
import { User } from "../../entities/User.js";
import { ApiError } from "../../utils/ApiError.js";
import type { RegisterDto, LoginDto } from "./auth.schema.js";
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
} from "../../providers/mail.provider.js";

function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'dev-secret-change-in-production';
}

export class AuthService {
  private userRepo = AppDataSource.getRepository(User);

  private signToken(userId: string, rememberMe = false): string {
    const expiresIn = rememberMe ? "30d" : "7d";
    return jwt.sign({ sub: userId }, getJwtSecret(), { expiresIn });
  }

  async register(dto: RegisterDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const normalizedUsername = dto.username.trim().toLowerCase();

    const existingEmail = await this.userRepo.findOneBy({
      email: normalizedEmail,
    });
    if (existingEmail) {
      throw ApiError.badRequest("User with this email already exists");
    }

    const existingUsername = await this.userRepo.findOneBy({
      username: normalizedUsername,
    });
    if (existingUsername) {
      throw ApiError.badRequest("This username is already taken");
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = this.userRepo.create({
      email: normalizedEmail,
      username: normalizedUsername,
      displayName: dto.displayName.trim(),
      passwordHash,
      emailVerified: false,
    });

    await this.userRepo.save(user);

    const verifyToken = jwt.sign(
      { sub: user.id, purpose: "verify" },
      getJwtSecret(),
      { expiresIn: "1d" },
    );

    try {
      await sendVerificationEmail(user.email, verifyToken);
    } catch (err) {
      console.error("Failed to send verification email:", err);
    }

    const token = this.signToken(user.id, false);
    const { passwordHash: _, ...safeUser } = user;

    return {
      user: safeUser,
      token,
      message: "Registration successful. Please check your email to verify your account.",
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

    const token = this.signToken(user.id, dto.rememberMe);
    const { passwordHash: _, ...safeUser } = user;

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
      };
      if (payload.purpose !== "verify") {
        throw ApiError.badRequest("Invalid verification token");
      }

      const user = await this.userRepo.findOneBy({ id: payload.sub });
      if (!user) {
        throw ApiError.notFound("User not found");
      }

      if (!user.emailVerified) {
        user.emailVerified = true;
        await this.userRepo.save(user);
      }

      return { verified: true, message: "Email successfully verified" };
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw ApiError.badRequest("Invalid or expired verification link");
    }
  }

  async forgotPassword(email: string) {
    const user = await this.userRepo.findOneBy({
      email: email.trim().toLowerCase(),
    });
    if (user) {
      const resetToken = jwt.sign(
        { sub: user.id, purpose: "reset" },
        getJwtSecret(),
        { expiresIn: "15m" },
      );
      try {
        await sendPasswordResetEmail(user.email, resetToken);
      } catch (err) {
        console.error("Failed to send password reset email:", err);
      }
    }
    return {
      message: "If the account exists, instructions have been sent to your email",
    };
  }

  async resetPassword(token: string, newPassword: string) {
    try {
      const payload = jwt.verify(token, getJwtSecret()) as {
        sub: string;
        purpose?: string;
      };
      if (payload.purpose !== "reset") {
        throw ApiError.badRequest("Invalid reset token");
      }

      const user = await this.userRepo.findOneBy({ id: payload.sub });
      if (!user) {
        throw ApiError.notFound("User not found");
      }

      user.passwordHash = await bcrypt.hash(newPassword, 10);
      await this.userRepo.save(user);
      return { message: "Password successfully updated" };
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw ApiError.badRequest("Invalid or expired reset token");
    }
  }
}