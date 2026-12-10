import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { AppDataSource } from "../../config/data-source.js";
import { User } from "../../entities/User.js";
import { ApiError } from "../../common/ApiError.js";
import type { RegisterDto, LoginDto } from "./auth.schema.js";
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
} from "../../common/mailService.js";

export class AuthService {
  private userRepo = AppDataSource.getRepository(User);

  private signToken(userId: string, rememberMe = false): string {
    const expiresIn = rememberMe ? "30d" : "7d";
    return jwt.sign({ sub: userId }, process.env.JWT_SECRET!, { expiresIn });
  }

  async register(dto: RegisterDto) {
    const existingEmail = await this.userRepo.findOneBy({
      email: dto.email.toLowerCase(),
    });
    if (existingEmail) {
      throw ApiError.badRequest("User with this email already exists");
    }

    const existingUsername = await this.userRepo.findOneBy({
      username: dto.username.toLowerCase(),
    });
    if (existingUsername) {
      throw ApiError.badRequest("This username is already taken");
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = this.userRepo.create({
      email: dto.email.toLowerCase(),
      username: dto.username.toLowerCase(),
      displayName: dto.displayName,
      passwordHash,
      emailVerified: false,
    });

    await this.userRepo.save(user);

    const verifyToken = jwt.sign(
      { sub: user.id, purpose: "verify" },
      process.env.JWT_SECRET!,
      {
        expiresIn: "1d",
      },
    );
    await sendVerificationEmail(user.email, verifyToken);

    const token = this.signToken(user.id, false);
    const { passwordHash: _, ...safeUser } = user;

    return { user: safeUser, token };
  }

  async login(dto: LoginDto) {
    const identifier = dto.login.toLowerCase();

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
      const payload = jwt.verify(token, process.env.JWT_SECRET!) as {
        sub: string;
        purpose?: string;
      };
      if (payload.purpose !== "verify") throw new Error();

      const user = await this.userRepo.findOneBy({ id: payload.sub });
      if (!user) throw ApiError.notFound("User not found");

      user.emailVerified = true;
      await this.userRepo.save(user);
      return { verified: true };
    } catch {
      throw ApiError.badRequest(
        "Invalid or expired verification link",
      );
    }
  }

  async forgotPassword(email: string) {
    const user = await this.userRepo.findOneBy({ email: email.toLowerCase() });
    if (user) {
      const resetToken = jwt.sign(
        { sub: user.id, purpose: "reset" },
        process.env.JWT_SECRET!,
        {
          expiresIn: "15m",
        },
      );
      await sendPasswordResetEmail(user.email, resetToken);
    }
    return {
      message: "If the account exists, instructions have been sent to your email",
    };
  }

  async resetPassword(token: string, newPassword: string) {
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET!) as {
        sub: string;
        purpose?: string;
      };
      if (payload.purpose !== "reset") throw new Error();

      const user = await this.userRepo.findOneBy({ id: payload.sub });
      if (!user) throw ApiError.notFound("User not found");

      user.passwordHash = await bcrypt.hash(newPassword, 10);
      await this.userRepo.save(user);
      return { message: "Password successfully updated" };
    } catch {
      throw ApiError.badRequest(
        "Invalid or expired reset token",
      );
    }
  }
}
