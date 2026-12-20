import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { ApiError } from "../../../utils/ApiError.js";

const userRepoMock = {
  findOneBy: vi.fn(),
  create: vi.fn((d) => ({ id: "user-1", ...d })),
  save: vi.fn(async (e) => e),
  createQueryBuilder: vi.fn(),
};

const sendVerificationEmailMock = vi.fn();
const sendPasswordResetEmailMock = vi.fn();

vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    getRepository: vi.fn(() => userRepoMock),
  },
}));

vi.mock("../../../providers/mail.provider.js", () => ({
  sendVerificationEmail: (...args: any[]) => sendVerificationEmailMock(...args),
  sendPasswordResetEmail: (...args: any[]) => sendPasswordResetEmailMock(...args),
}));

import { AuthService } from "../auth.service.js";

function makeLoginQb(user: any) {
  const qb: Record<string, any> = {};
  const chain = () => qb;
  qb.addSelect = vi.fn(chain);
  qb.where = vi.fn(chain);
  qb.getOne = vi.fn().mockResolvedValue(user);
  return qb;
}

describe("AuthService", () => {
  let service: AuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    process.env.JWT_SECRET = "test-secret";
    sendVerificationEmailMock.mockResolvedValue(undefined);
    sendPasswordResetEmailMock.mockResolvedValue(undefined);
    service = new AuthService();
  });

  describe("register", () => {
    it("rejects duplicate email with 400", async () => {
      userRepoMock.findOneBy.mockResolvedValueOnce({ id: "existing" });

      await expect(
        service.register({
          email: "dup@test.dev",
          username: "newuser",
          displayName: "New",
          password: "password123",
        }),
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it("rejects duplicate username with 400", async () => {
      userRepoMock.findOneBy
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: "existing" });

      await expect(
        service.register({
          email: "unique@test.dev",
          username: "taken",
          displayName: "New",
          password: "password123",
        }),
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it("creates user, omits passwordHash, and still succeeds if email fails", async () => {
      userRepoMock.findOneBy.mockResolvedValue(null);
      sendVerificationEmailMock.mockRejectedValueOnce(new Error("SMTP down"));
      const consoleErr = vi.spyOn(console, "error").mockImplementation(() => {});

      const res = await service.register({
        email: "Dan@Test.dev",
        username: "Dan",
        displayName: "Dan",
        password: "password123",
      });

      expect(res.token).toEqual(expect.any(String));
      expect((res.user as any).passwordHash).toBeUndefined();
      expect(res.user.email).toBe("dan@test.dev");
      expect(consoleErr).toHaveBeenCalled();
    });
  });

  describe("login", () => {
    it("throws 401 when user is missing or password is wrong", async () => {
      userRepoMock.createQueryBuilder.mockReturnValueOnce(makeLoginQb(null));

      await expect(
        service.login({ login: "ghost", password: "123", rememberMe: false }),
      ).rejects.toMatchObject({ statusCode: 401 });

      const hash = await bcrypt.hash("real-pass", 4);
      userRepoMock.createQueryBuilder.mockReturnValueOnce(
        makeLoginQb({
          id: "u1",
          email: "u1@test.dev",
          username: "u1",
          passwordHash: hash,
        }),
      );

      await expect(
        service.login({ login: "u1", password: "wrong", rememberMe: false }),
      ).rejects.toMatchObject({ statusCode: 401 });
    });

    it("returns safe user and JWT on valid credentials", async () => {
      const hash = await bcrypt.hash("secret123", 4);
      userRepoMock.createQueryBuilder.mockReturnValueOnce(
        makeLoginQb({
          id: "u1",
          email: "u1@test.dev",
          username: "u1",
          passwordHash: hash,
        }),
      );

      const res = await service.login({
        login: "U1",
        password: "secret123",
        rememberMe: true,
      });

      expect(res.token).toEqual(expect.any(String));
      expect((res.user as any).passwordHash).toBeUndefined();
      const decoded = jwt.verify(res.token, "test-secret") as any;
      expect(decoded.sub).toBe("u1");
    });
  });

  describe("getMe", () => {
    it("throws 404 when user is not found", async () => {
      userRepoMock.findOneBy.mockResolvedValueOnce(null);
      await expect(service.getMe("missing")).rejects.toBeInstanceOf(ApiError);
      await expect(service.getMe("missing")).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });

  describe("verifyEmail", () => {
    it("rejects token with wrong purpose", async () => {
      const token = jwt.sign({ sub: "u1", purpose: "reset" }, "test-secret");
      await expect(service.verifyEmail(token)).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it("marks unverified email as verified", async () => {
      const token = jwt.sign({ sub: "u1", purpose: "verify" }, "test-secret");
      const user = { id: "u1", emailVerified: false };
      userRepoMock.findOneBy.mockResolvedValueOnce(user);

      const res = await service.verifyEmail(token);
      expect(user.emailVerified).toBe(true);
      expect(userRepoMock.save).toHaveBeenCalledWith(user);
      expect(res.verified).toBe(true);
    });
  });

  describe("forgotPassword & resetPassword", () => {
    it("returns generic message even when user does not exist", async () => {
      userRepoMock.findOneBy.mockResolvedValueOnce(null);
      const res = await service.forgotPassword("unknown@test.dev");

      expect(sendPasswordResetEmailMock).not.toHaveBeenCalled();
      expect(res.message).toContain("If the account exists");
    });

    it("updates passwordHash on valid reset token", async () => {
      const token = jwt.sign({ sub: "u1", purpose: "reset" }, "test-secret");
      const user = { id: "u1", passwordHash: "old" };
      userRepoMock.findOneBy.mockResolvedValueOnce(user);

      const res = await service.resetPassword(token, "newPassword123");

      expect(user.passwordHash).not.toBe("old");
      expect(await bcrypt.compare("newPassword123", user.passwordHash)).toBe(true);
      expect(res.message).toBe("Password successfully updated");
    });
  });
});