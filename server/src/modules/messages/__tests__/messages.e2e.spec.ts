import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp } from "../../../../tests/e2e/helpers/app.js";

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";

const { repos, emitMock, toMock, createAndEmitMock } = vi.hoisted(() => {
  const emitMock = vi.fn();
  const toMock = vi.fn(() => ({ emit: emitMock }));

  return {
    repos: {
      message: {
        find: vi.fn(),
        create: vi.fn((d) => ({ id: "m-new", createdAt: new Date("2026-01-01"), ...d })),
        save: vi.fn(async (e) => ({ id: "m-new", createdAt: new Date("2026-01-01"), ...e })),
      },
      user: {
        findOneBy: vi.fn(),
      },
    },
    emitMock,
    toMock,
    createAndEmitMock: vi.fn(),
  };
});


vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    getRepository: vi.fn((entity: { name: string }) => {
      if (entity.name === "Message") return repos.message;
      if (entity.name === "User") return repos.user;
      throw new Error(`Unexpected entity: ${entity.name}`);
    }),
  },
}));

vi.mock("../../../socket.js", () => ({
  getIO: vi.fn(() => ({ to: toMock })),
}));

vi.mock("../../notifications/notifications.service.js", () => ({
  NotificationsService: class {
    createAndEmit = createAndEmitMock;
  },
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


import { messagesRouter } from "../messages.router.js";

describe("E2E /api/messages", () => {
  const app = createTestApp({
    repos,
    defaultUserId: U1,
    routes: [{ path: "/api/messages", router: messagesRouter }],
  });

  beforeEach(() => {
    vi.clearAllMocks();
    createAndEmitMock.mockResolvedValue(null);
  });

  it("GET /api/messages returns conversations list", async () => {
    const me = { id: U1, username: "dan", displayName: "Dan", avatarUrl: null };
    const alex = { id: U2, username: "alex", displayName: "Alex", avatarUrl: null };
    repos.message.find.mockResolvedValueOnce([
      {
        id: "m1",
        senderId: U2,
        receiverId: U1,
        content: "Hey",
        createdAt: new Date("2026-01-01"),
        sender: alex,
        receiver: me,
      },
    ]);

    const res = await request(app).get("/api/messages");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].partner.id).toBe(U2);
  });

  it("GET /api/messages/:userId validates UUID and returns chat history", async () => {
    const bad = await request(app).get("/api/messages/not-a-uuid");
    expect(bad.status).toBe(400);

    repos.user.findOneBy.mockResolvedValueOnce({
      id: U2,
      username: "alex",
      displayName: "Alex",
      avatarUrl: null,
    });
    repos.message.find.mockResolvedValueOnce([{ id: "m1", content: "Hi" }]);

    const ok = await request(app).get(`/api/messages/${U2}`);
    expect(ok.status).toBe(200);
    expect(ok.body.messages).toHaveLength(1);
  });

  it("POST /api/messages/:userId creates message (201), emits socket events and notifies", async () => {
    const emptyRes = await request(app)
      .post(`/api/messages/${U2}`)
      .send({ content: "   " });
    expect(emptyRes.status).toBe(400);

    repos.user.findOneBy
      .mockResolvedValueOnce({ id: U2, username: "alex", displayName: "Alex" })
      .mockResolvedValueOnce({ id: U1, username: "dan", displayName: "Dan" });

    const res = await request(app)
      .post(`/api/messages/${U2}`)
      .send({ content: "  Hello from E2E  " });

    expect(res.status).toBe(201);
    expect(res.body.content).toBe("Hello from E2E");
    expect(emitMock).toHaveBeenCalledWith(
      "message:new",
      expect.objectContaining({ content: "Hello from E2E" }),
    );
    expect(createAndEmitMock).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: U2, actorId: U1, type: "NEW_MESSAGE" }),
    );
  });
});