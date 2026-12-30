import { beforeEach, describe, expect, it, vi } from "vitest";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { ApiError } from "../../../utils/ApiError.js";

const userRepoMock = {
  findOneBy: vi.fn(),
  findOne: vi.fn(),
  remove: vi.fn(async (e) => e),
  create: vi.fn((d) => ({ id: "user-1", ...d })),
  save: vi.fn(async (e) => e),
  createQueryBuilder: vi.fn(),
};

const txRepoMock = {
  createQueryBuilder: vi.fn(),
};

const sendVerificationEmailMock = vi.fn();
const sendPasswordResetEmailMock = vi.fn();
const disconnectUserSocketsMock = vi.fn();

vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    getRepository: vi.fn(() => userRepoMock),
    transaction: vi.fn(async (cb: (manager: any) => Promise<any>) =>
      cb({ getRepository: vi.fn(() => txRepoMock) }),
    ),
  },
}));

vi.mock("../../../providers/mail.provider.js", () => ({
  sendVerificationEmail: (...args: any[]) => sendVerificationEmailMock(...args),
  sendPasswordResetEmail: (...args: any[]) =>
    sendPasswordResetEmailMock(...args),
}));

vi.mock("../../../socket.js", () => ({
  disconnectUserSockets: (...args: any[]) => disconnectUserSocketsMock(...args),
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

function makeResetQb(user: any, affected = 1) {
  const selectQb: Record<string, any> = {};
  const chainSelect = () => selectQb;
  selectQb.setLock = vi.fn(chainSelect);
  selectQb.addSelect = vi.fn(chainSelect);
  selectQb.where = vi.fn(chainSelect);
  selectQb.getOne = vi.fn().mockResolvedValue(user);

  const updateQb: Record<string, any> = {};
  const chainUpdate = () => updateQb;
  updateQb.update = vi.fn(chainUpdate);
  updateQb.set = vi.fn(chainUpdate);
  updateQb.where = vi.fn(chainUpdate);
  updateQb.execute = vi.fn().mockResolvedValue({ affected });

  return { selectQb, updateQb };
}

describe("AuthService", () => {
  let service: AuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    process.env.JWT_SECRET = "test-secret-key-min-16-chars";
    sendVerificationEmailMock.mockResolvedValue(undefined);
    sendPasswordResetEmailMock.mockResolvedValue(undefined);
    service = new AuthService();
  });

  describe("register", () => {
    it("rejects duplicate email with 400", async () => {
      userRepoMock.findOneBy.mockResolvedValueOnce({
        id: "existing",
        emailVerified: true,
      });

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
        .mockResolvedValueOnce({ id: "existing", emailVerified: true });

      await expect(
        service.register({
          email: "unique@test.dev",
          username: "taken",
          displayName: "New",
          password: "password123",
        }),
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it("creates unverified user, omits passwordHash, and still succeeds if email fails", async () => {
      userRepoMock.findOneBy.mockResolvedValue(null);
      sendVerificationEmailMock.mockRejectedValueOnce(new Error("SMTP down"));
      const consoleErr = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      const res = await service.register({
        email: "Dan@Test.dev",
        username: "Dan",
        displayName: "Dan",
        password: "password123",
      });

      expect(res.requiresEmailVerification).toBe(true);
      expect(res.user.emailVerified).toBe(false);
      expect((res as any).token).toBeUndefined();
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
          emailVerified: true,
          tokenVersion: 0,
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
          emailVerified: true,
          tokenVersion: 0,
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
      const decoded = jwt.verify(
        res.token,
        "test-secret-key-min-16-chars",
      ) as any;
      expect(decoded.sub).toBe("u1");
      expect(decoded.tv).toBe(0);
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
      const token = jwt.sign(
        { sub: "u1", purpose: "reset" },
        "test-secret-key-min-16-chars",
      );
      await expect(service.verifyEmail(token)).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it("marks unverified email as verified", async () => {
      const token = jwt.sign(
        { sub: "u1", purpose: "verify", tv: 0 },
        "test-secret-key-min-16-chars",
      );
      const user = { id: "u1", emailVerified: false, tokenVersion: 0 };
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

    it("updates password, revokes sessions, and disconnects sockets on valid reset token", async () => {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");
      const { selectQb, updateQb } = makeResetQb({
        id: "u1",
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      });

      txRepoMock.createQueryBuilder
        .mockReturnValueOnce(selectQb)
        .mockReturnValueOnce(updateQb);

      const res = await service.resetPassword(rawToken, "newPassword123");

      expect(updateQb.set).toHaveBeenCalledWith(
        expect.objectContaining({
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
        }),
      );
      expect(disconnectUserSocketsMock).toHaveBeenCalledWith("u1");
      expect(res.message).toBe("Password successfully updated");
    });
  });
});
