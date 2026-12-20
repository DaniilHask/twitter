import { beforeEach, describe, expect, it, vi } from "vitest";

const serviceMocks = vi.hoisted(() => ({
  listGroups: vi.fn(),
  createGroup: vi.fn(),
  updateGroup: vi.fn(),
  getGroupById: vi.fn(),
  joinGroup: vi.fn(),
  leaveGroup: vi.fn(),
  createGroupPost: vi.fn(),
}));

vi.mock("../groups.service.js", () => ({
  GroupsService: class {
    listGroups = serviceMocks.listGroups;
    createGroup = serviceMocks.createGroup;
    updateGroup = serviceMocks.updateGroup;
    getGroupById = serviceMocks.getGroupById;
    joinGroup = serviceMocks.joinGroup;
    leaveGroup = serviceMocks.leaveGroup;
    createGroupPost = serviceMocks.createGroupPost;
  },
}));

import { GroupsController } from "../groups.controller.js";

function makeRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe("GroupsController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("list parses query params and returns service result", async () => {
    const payload = { items: [], meta: { page: 2, limit: 5, total: 0 } };
    serviceMocks.listGroups.mockResolvedValue(payload);

    const req: any = {
      userId: "u1",
      query: { page: "2", limit: "5", search: "  ts  " },
    };
    const res = makeRes();
    const next = vi.fn();

    await GroupsController.list(req, res, next);

    expect(serviceMocks.listGroups).toHaveBeenCalledWith("u1", 2, 5, "ts");
    expect(res.json).toHaveBeenCalledWith(payload);
    expect(next).not.toHaveBeenCalled();
  });

  it("join returns 200 for existing member and 201 for new member", async () => {
    serviceMocks.joinGroup
      .mockResolvedValueOnce({ alreadyMember: true, message: "Already a member", isMember: true })
      .mockResolvedValueOnce({ alreadyMember: false, message: "Joined group", isMember: true });

    const res1 = makeRes();
    await GroupsController.join({ params: { id: "g1" }, userId: "u1" } as any, res1, vi.fn());
    expect(res1.status).toHaveBeenCalledWith(200);

    const res2 = makeRes();
    await GroupsController.join({ params: { id: "g1" }, userId: "u2" } as any, res2, vi.fn());
    expect(res2.status).toHaveBeenCalledWith(201);
  });

  it("forwards zod validation error to next()", async () => {
    const req: any = { params: { id: "g1" }, userId: "u1", body: { content: "" } };
    const res = makeRes();
    const next = vi.fn();

    await GroupsController.createPost(req, res, next);

    expect(serviceMocks.createGroupPost).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toBeInstanceOf(Error);
  });
});