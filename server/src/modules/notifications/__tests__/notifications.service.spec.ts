import { beforeEach, describe, expect, it, vi } from "vitest";

const repos = {
  notification: {
    create: vi.fn((d) => ({ id: "n-new", isRead: false, ...d })),
    save: vi.fn(async (e) => ({ id: "n-new", isRead: false, ...e })),
    findOne: vi.fn(),
    findAndCount: vi.fn(),
    countBy: vi.fn(),
    update: vi.fn(),
  },
  group: {
    createQueryBuilder: vi.fn(),
  },
};

const emitMock = vi.fn();
const toMock = vi.fn(() => ({ emit: emitMock }));

vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    getRepository: vi.fn((entity: { name: string }) => {
      if (entity.name === "Notification") return repos.notification;
      if (entity.name === "Group") return repos.group;
      throw new Error(`Unexpected entity: ${entity.name}`);
    }),
  },
}));

vi.mock("../../../socket.js", () => ({
  getIO: vi.fn(() => ({ to: toMock })),
}));

import { NotificationsService } from "../notifications.service.js";

function makeGroupsQb(groups: any[]) {
  const qb: Record<string, any> = {};
  const chain = () => qb;
  qb.where = vi.fn(chain);
  qb.getMany = vi.fn().mockResolvedValue(groups);
  return qb;
}

describe("NotificationsService", () => {
  let service: NotificationsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new NotificationsService();
  });

  describe("createAndEmit", () => {
    it("returns null when recipientId equals actorId", async () => {
      const res = await service.createAndEmit({
        recipientId: "u1",
        actorId: "u1",
        type: "NEW_POST" as any,
        message: "Self",
        link: "/",
      });

      expect(res).toBeNull();
      expect(repos.notification.save).not.toHaveBeenCalled();
      expect(toMock).not.toHaveBeenCalled();
    });

    it("attaches group from /groups/:id link and emits notification:new", async () => {
      const actor = {
        id: "u2",
        username: "alex",
        displayName: "Alex",
        avatarUrl: null,
      };
      const createdAt = new Date("2026-01-01T10:00:00Z");

      repos.notification.save.mockResolvedValueOnce({ id: "n1" });
      repos.notification.findOne.mockResolvedValueOnce({
        id: "n1",
        type: "NEW_GROUP_POST",
        message: "New post in group",
        link: "/groups/g1/posts/p1",
        isRead: false,
        createdAt,
        actor,
      });
      repos.group.createQueryBuilder.mockReturnValueOnce(
        makeGroupsQb([
          { id: "g1", name: "Core Devs", slug: "core-devs", avatarUrl: null },
        ]),
      );

      const payload = await service.createAndEmit({
        recipientId: "u1",
        actorId: "u2",
        type: "NEW_GROUP_POST" as any,
        message: "New post in group",
        link: "/groups/g1/posts/p1",
      });

      expect(payload).toEqual({
        id: "n1",
        type: "NEW_GROUP_POST",
        message: "New post in group",
        link: "/groups/g1/posts/p1",
        isRead: false,
        createdAt,
        actor,
        group: {
          id: "g1",
          name: "Core Devs",
          slug: "core-devs",
          avatarUrl: null,
        },
      });
      expect(toMock).toHaveBeenCalledWith("user:u1");
      expect(emitMock).toHaveBeenCalledWith("notification:new", payload);
    });

    it("prefers explicit group payload over attached group", async () => {
      const actor = {
        id: "u2",
        username: "alex",
        displayName: "Alex",
        avatarUrl: null,
      };
      const explicitGroup = { id: "custom", name: "Custom", slug: "custom" };

      repos.notification.save.mockResolvedValueOnce({ id: "n2" });
      repos.notification.findOne.mockResolvedValueOnce({
        id: "n2",
        type: "NEW_GROUP_POST",
        message: "Msg",
        link: "/groups/g1",
        isRead: false,
        createdAt: new Date("2026-01-01"),
        actor,
      });
      repos.group.createQueryBuilder.mockReturnValueOnce(makeGroupsQb([]));

      const payload = await service.createAndEmit({
        recipientId: "u1",
        actorId: "u2",
        type: "NEW_GROUP_POST" as any,
        message: "Msg",
        link: "/groups/g1",
        group: explicitGroup,
      });

      expect(payload?.group).toEqual(explicitGroup);
    });
  });

  describe("getUserNotifications", () => {
    it("returns unreadCount, enriched items, and pagination meta", async () => {
      const actor = {
        id: "u2",
        username: "alex",
        displayName: "Alex",
        avatarUrl: undefined,
      };
      repos.notification.findAndCount.mockResolvedValueOnce([
        [
          {
            id: "n1",
            type: "NEW_POST",
            message: "Hello",
            link: "/",
            isRead: false,
            createdAt: new Date("2026-01-01"),
            actor,
          },
        ],
        20,
      ]);
      repos.notification.countBy.mockResolvedValueOnce(4);

      const res = await service.getUserNotifications("u1", 1, 15);

      expect(res.unreadCount).toBe(4);
      expect(res.items[0]).toMatchObject({
        id: "n1",
        group: null,
        actor: { id: "u2", avatarUrl: null },
      });
      expect(res.meta).toEqual({
        page: 1,
        limit: 15,
        total: 20,
        totalPages: 2,
        hasMore: true,
      });
    });
  });

  describe("markAsRead & markAllAsRead", () => {
    it("updates single notification scoped by recipientId", async () => {
      const res = await service.markAsRead("n1", "u1");
      expect(repos.notification.update).toHaveBeenCalledWith(
        { id: "n1", recipientId: "u1" },
        { isRead: true },
      );
      expect(res).toEqual({ success: true });
    });

    it("updates all unread notifications for recipientId", async () => {
      const res = await service.markAllAsRead("u1");
      expect(repos.notification.update).toHaveBeenCalledWith(
        { recipientId: "u1", isRead: false },
        { isRead: true },
      );
      expect(res).toEqual({ success: true });
    });
  });
});