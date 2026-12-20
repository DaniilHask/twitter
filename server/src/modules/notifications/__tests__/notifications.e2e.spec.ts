import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp } from "../../../../tests/e2e/helpers/app.js";

const U1 = "11111111-1111-4111-8111-111111111111";

const repos = vi.hoisted(() => ({
  notification: {
    findAndCount: vi.fn(),
    countBy: vi.fn(),
    update: vi.fn(),
  },
  group: {
    createQueryBuilder: vi.fn(),
  },
}));

vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    getRepository: vi.fn((entity: {name: string}) => {
      if (entity.name === "Notification") return repos.notification;
      if (entity.name === "Group") return repos.group;
      throw new Error(`Unexpected entity: ${entity.name}`);
    }),
  },
}));

vi.mock("../../../socket.js", () => ({
  getIO: vi.fn(() => ({ to: vi.fn(() => ({ emit: vi.fn() })) })),
}));


vi.mock("../../../middlewares/auth.middleware.js", () => {
  const passAuth = (req: any, _res: any, next: any) => {
    req.userId = req.header("x-test-user-id") ?? U1;
    next();
  };

  return {
    requireAuth: passAuth,
    authMiddleware: passAuth,
  };
});

import { notificationsRouter } from "../notifications.router.js";

describe("E2E /api/notifications", () => {
  const app = createTestApp({
    repos,
    defaultUserId: U1,
    routes: [{ path: "/api/notifications", router: notificationsRouter }],
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/notifications returns unreadCount, enriched items and 400 on invalid limit", async () => {
    repos.notification.findAndCount.mockResolvedValueOnce([
      [
        {
          id: "n1",
          type: "NEW_POST",
          message: "Hi",
          link: "/",
          isRead: false,
          createdAt: new Date("2026-01-01"),
          actor: { id: "u2", username: "alex", displayName: "Alex", avatarUrl: null },
        },
      ],
      1,
    ]);
    repos.notification.countBy.mockResolvedValueOnce(1);

    const ok = await request(app).get("/api/notifications?page=1&limit=15");
    expect(ok.status).toBe(200);
    expect(ok.body.unreadCount).toBe(1);
    expect(ok.body.items[0].id).toBe("n1");

    const bad = await request(app).get("/api/notifications?limit=999");
    expect(bad.status).toBe(400);
  });

  it("PATCH /api/notifications/:id/read and /read-all mark notifications as read", async () => {
    const one = await request(app).patch("/api/notifications/n1/read");
    expect(one.status).toBe(200);
    expect(one.body).toEqual({ success: true });

    const all = await request(app).patch("/api/notifications/read-all");
    expect(all.status).toBe(200);
    expect(all.body).toEqual({ success: true });
  });
});