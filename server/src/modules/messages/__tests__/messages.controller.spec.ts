import { beforeEach, describe, expect, it, vi } from "vitest";

const messagesServiceMocks = vi.hoisted(() => ({
  getConversations: vi.fn(),
  getMessagesWithUser: vi.fn(),
  sendMessage: vi.fn(),
}));

vi.mock("../messages.service.js", () => ({
  MessagesService: class {
    getConversations = messagesServiceMocks.getConversations;
    getMessagesWithUser = messagesServiceMocks.getMessagesWithUser;
    sendMessage = messagesServiceMocks.sendMessage;
  },
}));

import { MessagesController } from "../messages.controller.js";

function makeRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe("MessagesController", () => {
  const validUuid = "550e8400-e29b-41d4-a716-446655440000";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("getConversations delegates with req.userId", async () => {
    const convs = [{ partner: { id: "u2" } }];
    messagesServiceMocks.getConversations.mockResolvedValueOnce(convs);
    const res = makeRes();

    await MessagesController.getConversations({ userId: "u1" } as any, res, vi.fn());
    expect(messagesServiceMocks.getConversations).toHaveBeenCalledWith("u1");
    expect(res.json).toHaveBeenCalledWith(convs);
  });

  it("getChat validates UUID param and forwards invalid param to next()", async () => {
    const chat = { partner: { id: validUuid }, messages: [] };
    messagesServiceMocks.getMessagesWithUser.mockResolvedValueOnce(chat);
    const res = makeRes();

    await MessagesController.getChat(
      { userId: "u1", params: { userId: validUuid } } as any,
      res,
      vi.fn(),
    );
    expect(messagesServiceMocks.getMessagesWithUser).toHaveBeenCalledWith(
      "u1",
      validUuid,
    );
    expect(res.json).toHaveBeenCalledWith(chat);

    const next = vi.fn();
    await MessagesController.getChat(
      { userId: "u1", params: { userId: "bad-id" } } as any,
      makeRes(),
      next,
    );
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("send validates params & body and returns 201", async () => {
    const msg = { id: "m1", content: "Hey" };
    messagesServiceMocks.sendMessage.mockResolvedValueOnce(msg);
    const res = makeRes();

    await MessagesController.send(
      {
        userId: "u1",
        params: { userId: validUuid },
        body: { content: "  Hey  " },
      } as any,
      res,
      vi.fn(),
    );
    expect(messagesServiceMocks.sendMessage).toHaveBeenCalledWith(
      "u1",
      validUuid,
      "Hey",
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(msg);

    const next = vi.fn();
    await MessagesController.send(
      {
        userId: "u1",
        params: { userId: validUuid },
        body: { content: "" },
      } as any,
      makeRes(),
      next,
    );
    expect(next).toHaveBeenCalledTimes(1);
  });
});