import { beforeEach, describe, expect, it, vi } from "vitest";

const notificationsServiceMocks = vi.hoisted(() => ({
  getUserNotifications: vi.fn(),
  markAsRead: vi.fn(),
  markAllAsRead: vi.fn(),
}));

vi.mock("../notifications.service.js", () => ({
  NotificationsService: class {
    getUserNotifications = notificationsServiceMocks.getUserNotifications;
    markAsRead = notificationsServiceMocks.markAsRead;
    markAllAsRead = notificationsServiceMocks.markAllAsRead;
  },
}));

import { NotificationsController } from "../notifications.controller.js";

function makeRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe("NotificationsController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("list parses query params with defaults and delegates to service", async () => {
    const payload = { items: [], unreadCount: 0 };
    notificationsServiceMocks.getUserNotifications.mockResolvedValueOnce(payload);
    const res = makeRes();

    await NotificationsController.list(
      { userId: "u1", query: {} } as any,
      res,
      vi.fn(),
    );
    expect(notificationsServiceMocks.getUserNotifications).toHaveBeenCalledWith(
      "u1",
      1,
      15,
    );
    expect(res.json).toHaveBeenCalledWith(payload);

    const next = vi.fn();
    await NotificationsController.list(
      { userId: "u1", query: { limit: "100" } } as any,
      makeRes(),
      next,
    );
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("readOne and readAll delegate with userId", async () => {
    notificationsServiceMocks.markAsRead.mockResolvedValueOnce({ success: true });
    notificationsServiceMocks.markAllAsRead.mockResolvedValueOnce({ success: true });
    const res = makeRes();

    await NotificationsController.readOne(
      { params: { id: "n1" }, userId: "u1" } as any,
      res,
      vi.fn(),
    );
    expect(notificationsServiceMocks.markAsRead).toHaveBeenCalledWith("n1", "u1");

    await NotificationsController.readAll({ userId: "u1" } as any, res, vi.fn());
    expect(notificationsServiceMocks.markAllAsRead).toHaveBeenCalledWith("u1");
  });
});