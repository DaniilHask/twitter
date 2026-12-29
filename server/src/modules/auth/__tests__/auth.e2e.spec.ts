import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp } from "../../../../tests/e2e/helpers/app.js";

const U1 = "11111111-1111-4111-8111-111111111111";

const { repos, sendVerificationEmailMock, sendResetPasswordEmailMock } =
  vi.hoisted(() => ({
    repos: {
      user: {
        findOne: vi.fn(),
        findOneBy: vi.fn(),
        create: vi.fn((d) => ({ id: U1, isEmailVerified: false, ...d })),
        save: vi.fn(async (e) => ({ id: U1, ...e })),
        createQueryBuilder: vi.fn(() => ({
          addSelect: vi.fn().mockReturnThis(),
          where: vi.fn().mockReturnThis(),
          getOne: vi.fn().mockResolvedValue(null),
        })),
      },
    },
    sendVerificationEmailMock: vi.fn(),
    sendResetPasswordEmailMock: vi.fn(),
  }));

vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    getRepository: vi.fn((entity: { name: string }) => {
      if (entity.name === "User") return repos.user;
      return {};
    }),
  },
}));

vi.mock("../../../services/email.service.js", () => ({
  EmailService: class {
    sendVerificationEmail = sendVerificationEmailMock;
    sendResetPasswordEmail = sendResetPasswordEmailMock;
  },
}));

vi.mock("../../../providers/mail.provider.js", () => ({
  sendVerificationEmail: (...args: any[]) => sendVerificationEmailMock(...args),
  sendPasswordResetEmail: (...args: any[]) =>
    sendResetPasswordEmailMock(...args),
}));

vi.mock("../../../middlewares/auth.middleware.js", () => {
  const passAuth = (req: any, _res: any, next: any) => {
    const resolvedId = req.header("x-test-user-id") ?? U1;
    req.userId = resolvedId;
    req.user = { id: resolvedId, emailVerified: true };
    next();
  };

  const requireVerifiedEmail = (_req: any, _res: any, next: any) => {
    next();
  };

  return {
    requireAuth: passAuth,
    authMiddleware: passAuth,
    requireVerifiedEmail,
  };
});

import { authRouter } from "../auth.router.js";

describe("E2E /api/auth", () => {
  const app = createTestApp({
    repos,
    defaultUserId: U1,
    routes: [{ path: "/api/auth", router: authRouter }],
  });

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_SECRET = "test-secret-key-min-16-chars";
    process.env.SESSION_SECRET = "test-session-secret-min-16-chars";
    sendVerificationEmailMock.mockResolvedValue(undefined);
    sendResetPasswordEmailMock.mockResolvedValue(undefined);
  });

  it("POST /api/auth/register validates input, rejects duplicates (400), creates user (201)", async () => {
    const invalid = await request(app)
      .post("/api/auth/register")
      .send({ email: "bad" });
    expect(invalid.status).toBe(400);

    repos.user.findOneBy.mockResolvedValueOnce({
      id: U1,
      email: "dan@example.com",
    });
    const dup = await request(app).post("/api/auth/register").send({
      email: "dan@example.com",
      username: "dan_dev",
      password: "Password123!",
      displayName: "Dan",
    });
    expect(dup.status).toBe(400);

    repos.user.findOneBy.mockResolvedValue(null);
    const ok = await request(app).post("/api/auth/register").send({
      email: "new@example.com",
      username: "new_dev",
      password: "Password123!",
      displayName: "New Dev",
    });
    expect(ok.status).toBe(201);
    expect(ok.body.user?.passwordHash).toBeUndefined();
  });

  it("POST /api/auth/login returns 401 on invalid credentials", async () => {
    const res = await request(app).post("/api/auth/login").send({
      login: "ghost@example.com",
      password: "Password123!",
    });
    expect(res.status).toBe(401);
  });

  it("GET /api/auth/me returns current user and POST /api/auth/logout clears session", async () => {
    repos.user.findOneBy.mockResolvedValueOnce({
      id: U1,
      email: "dan@example.com",
      username: "dan_dev",
      displayName: "Dan",
    });

    const me = await request(app).get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.id).toBe(U1);

    const logout = await request(app).post("/api/auth/logout");
    expect(logout.status).toBe(204);
  });

  it("POST /api/auth/forgot-password returns generic 200 for unknown email", async () => {
    repos.user.findOne.mockResolvedValueOnce(null);
    const res = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "unknown@example.com" });
    expect(res.status).toBe(200);
  });
});
