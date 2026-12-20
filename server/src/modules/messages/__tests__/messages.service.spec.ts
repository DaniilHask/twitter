import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../../utils/ApiError.js";

const repos = {
  message: {
    find: vi.fn(),
    create: vi.fn((d) => ({ id: "m-new", createdAt: new Date("2026-01-01"), ...d })),
    save: vi.fn(async (e) => ({ id: "m-new", createdAt: new Date("2026-01-01"), ...e })),
  },
  user: {
    findOneBy: vi.fn(),
  },
};

const createAndEmitMock = vi.fn();
const emitMock = vi.fn();
const toMock = vi.fn(() => ({ emit: emitMock }));

vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    getRepository: vi.fn((entity: { name: string }) => {
      if (entity.name === "Message") return repos.message;
      if (entity.name === "User") return repos.user;
      throw new Error(`Unexpected entity: ${entity.name}`);
    }),
  },
}));

vi.mock("../../../modules/notifications/notifications.service.js", () => ({
  NotificationsService: class {
    createAndEmit = createAndEmitMock;
  },
}));

vi.mock("../../../socket.js", () => ({
  getIO: vi.fn(() => ({ to: toMock })),
}));

import { MessagesService } from "../messages.service.js";

describe("MessagesService", () => {
  let service: MessagesService;

  beforeEach(() => {
    vi.clearAllMocks();
    createAndEmitMock.mockResolvedValue(null);
    service = new MessagesService();
  });

  describe("getConversations", () => {
    it("deduplicates conversations by partner keeping only the latest message", async () => {
      const me = { id: "u1", username: "dan", displayName: "Dan", avatarUrl: null };
      const alex = {
        id: "u2",
        username: "alex",
        displayName: "Alex",
        avatarUrl: "https://example.com/alex.png",
      };

      repos.message.find.mockResolvedValueOnce([
        {
          id: "m2",
          senderId: "u2",
          receiverId: "u1",
          content: "Latest",
          createdAt: new Date("2026-01-02"),
          sender: alex,
          receiver: me,
        },
        {
          id: "m1",
          senderId: "u1",
          receiverId: "u2",
          content: "Earlier",
          createdAt: new Date("2026-01-01"),
          sender: me,
          receiver: alex,
        },
      ]);

      const list = await service.getConversations("u1");
      expect(list).toEqual([
        {
          partner: {
            id: "u2",
            username: "alex",
            displayName: "Alex",
            avatarUrl: "https://example.com/alex.png",
          },
          lastMessage: {
            id: "m2",
            content: "Latest",
            senderId: "u2",
            createdAt: new Date("2026-01-02"),
          },
        },
      ]);
    });
  });

  describe("getMessagesWithUser", () => {
    it("throws 404 when partner does not exist", async () => {
      repos.user.findOneBy.mockResolvedValueOnce(null);
      await expect(service.getMessagesWithUser("u1", "missing")).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it("returns partner summary and messages", async () => {
      const partner = {
        id: "u2",
        username: "alex",
        displayName: "Alex",
        avatarUrl: undefined,
      };
      const msgs = [{ id: "m1", content: "Hi" }];

      repos.user.findOneBy.mockResolvedValueOnce(partner);
      repos.message.find.mockResolvedValueOnce(msgs);

      const res = await service.getMessagesWithUser("u1", "u2");
      expect(res).toEqual({
        partner: {
          id: "u2",
          username: "alex",
          displayName: "Alex",
          avatarUrl: null,
        },
        messages: msgs,
      });
    });
  });

  describe("sendMessage", () => {
    it("rejects empty content, self-messages, and unknown receivers", async () => {
      await expect(service.sendMessage("u1", "u2", "   ")).rejects.toMatchObject({
        statusCode: 400,
      });

      await expect(service.sendMessage("u1", "u1", "Hi")).rejects.toMatchObject({
        statusCode: 400,
      });

      repos.user.findOneBy.mockResolvedValueOnce(null);
      await expect(service.sendMessage("u1", "u2", "Hi")).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it("saves trimmed message, emits to both users, and triggers notification", async () => {
      const receiver = { id: "u2", username: "alex", displayName: "Alex" };
      const sender = { id: "u1", username: "dan", displayName: "Dan" };
      const saved = {
        id: "m10",
        senderId: "u1",
        receiverId: "u2",
        content: "Hello!",
        createdAt: new Date("2026-01-01"),
      };

      repos.user.findOneBy
        .mockResolvedValueOnce(receiver)
        .mockResolvedValueOnce(sender);
      repos.message.save.mockResolvedValueOnce(saved);

      const res = await service.sendMessage("u1", "u2", "  Hello!  ");

      expect(res).toEqual(saved);
      expect(toMock).toHaveBeenCalledWith("user:u2");
      expect(toMock).toHaveBeenCalledWith("user:u1");
      expect(emitMock).toHaveBeenCalledTimes(2);
      expect(emitMock).toHaveBeenCalledWith("message:new", saved);
      expect(createAndEmitMock).toHaveBeenCalledWith({
        recipientId: "u2",
        actorId: "u1",
        type: "NEW_MESSAGE",
        message: "New message from Dan (@dan)",
        link: "/messages?user=u1",
      });
    });
  });
});