import { beforeEach, describe, expect, it, vi } from "vitest";

const authServiceMocks = vi.hoisted(() => ({
  register: vi.fn(),
  login: vi.fn(),
  getMe: vi.fn(),
  verifyEmail: vi.fn(),
  forgotPassword: vi.fn(),
  resetPassword: vi.fn(),
}));

vi.mock("../auth.service.js", () => ({
  AuthService: class {
    register = authServiceMocks.register;
    login = authServiceMocks.login;
    getMe = authServiceMocks.getMe;
    verifyEmail = authServiceMocks.verifyEmail;
    forgotPassword = authServiceMocks.forgotPassword;
    resetPassword = authServiceMocks.resetPassword;
  },
}));

import { AuthController } from "../auth.controller.js";

function makeRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  res.clearCookie = vi.fn().mockReturnValue(res);
  res.end = vi.fn().mockReturnValue(res);
  return res;
}

describe("AuthController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("register returns 201 with parsed dto", async () => {
    const payload = { user: { id: "u1" }, token: "jwt" };
    authServiceMocks.register.mockResolvedValue(payload);

    const req: any = {
      body: {
        email: "dan@test.dev",
        username: "dan",
        displayName: "Dan",
        password: "password123",
      },
    };
    const res = makeRes();
    const next = vi.fn();

    await AuthController.register(req, res, next);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(payload);
    expect(next).not.toHaveBeenCalled();
  });

  it("login forwards zod errors to next()", async () => {
    const req: any = { body: { login: "", password: "" } };
    const res = makeRes();
    const next = vi.fn();

    await AuthController.login(req, res, next);

    expect(authServiceMocks.login).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("logout clears connect.sid cookie and returns 204", () => {
    const res = makeRes();
    AuthController.logout({} as any, res);

    expect(res.clearCookie).toHaveBeenCalledWith("connect.sid");
    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.end).toHaveBeenCalled();
  });

  it("verifyEmail reads token from body or query", async () => {
    authServiceMocks.verifyEmail.mockResolvedValue({ verified: true });
    const res = makeRes();

    await AuthController.verifyEmail(
      { body: {}, query: { token: "q-token" } } as any,
      res,
      vi.fn(),
    );

    expect(authServiceMocks.verifyEmail).toHaveBeenCalledWith("q-token");
    expect(res.json).toHaveBeenCalledWith({ verified: true });
  });

  it("me calls getMe with req.userId", async () => {
    const user = { id: "u1", username: "dan" };
    authServiceMocks.getMe.mockResolvedValue(user);
    const res = makeRes();

    await AuthController.me({ userId: "u1" } as any, res, vi.fn());

    expect(authServiceMocks.getMe).toHaveBeenCalledWith("u1");
    expect(res.json).toHaveBeenCalledWith(user);
  });
});