import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../../utils/ApiError.js";

const repos = {
  group: {
    create: vi.fn((d) => ({ id: "group-1", ...d })),
    save: vi.fn(async (e) => e),
    findOne: vi.fn(),
    createQueryBuilder: vi.fn(),
  },
  member: {
    create: vi.fn((d) => ({ id: "mem-1", ...d })),
    save: vi.fn(async (e) => e),
    findOne: vi.fn(),
    find: vi.fn(),
    delete: vi.fn(),
    createQueryBuilder: vi.fn(),
  },
  post: {
    create: vi.fn((d) => ({ id: "post-1", createdAt: new Date("2026-01-01"), ...d })),
    save: vi.fn(async (e) => e),
    findOne: vi.fn(),
    find: vi.fn(),
  },
  like: {
    find: vi.fn(),
    createQueryBuilder: vi.fn(),
  },
};

const createAndEmitMock = vi.fn().mockResolvedValue(undefined);
const attachEngagementStatsMock = vi.fn().mockResolvedValue({
  repostsCountMap: new Map(),
  userRepostedSet: new Set(),
  commentsCountMap: new Map(),
  viewsCountMap: new Map(),
  userViewedSet: new Set(),
});
const emitMock = vi.fn();
const toMock = vi.fn(() => ({ emit: emitMock }));



vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    getRepository: vi.fn((entity: { name: string }) => {
      if (entity.name === "Group") return repos.group;
      if (entity.name === "GroupMember") return repos.member;
      if (entity.name === "Post") return repos.post;
      if (entity.name === "Like") return repos.like;
      throw new Error(`Unexpected entity: ${entity.name}`);
    }),
  },
}));

vi.mock("../../notifications/notifications.service.js", () => ({
  NotificationsService: class {
    createAndEmit = createAndEmitMock;
  },
}));
vi.mock("../../src/modules/notifications/notifications.service.js", () => ({
  NotificationsService: class {
    createAndEmit = createAndEmitMock;
  },
}));

vi.mock("../../posts/posts.service.js", () => ({
  PostsService: class {
    attachEngagementStats = attachEngagementStatsMock;
  },
}));

vi.mock("../../../socket.js", () => ({
  getIO: vi.fn(() => ({ to: toMock })),
}));



import { GroupsService } from "../groups.service.js";

function makeGroupQb(groups: any[], total: number) {
  const qb: Record<string, any> = {};
  const chain = () => qb;
  qb.leftJoinAndSelect = vi.fn(chain);
  qb.orderBy = vi.fn(chain);
  qb.addOrderBy = vi.fn(chain);
  qb.andWhere = vi.fn(chain);
  qb.skip = vi.fn(chain);
  qb.take = vi.fn(chain);
  qb.getCount = vi.fn().mockResolvedValue(total);
  qb.getMany = vi.fn().mockResolvedValue(groups);
  return qb;
}

function makeMemberCountQb(rows: Array<{ groupId: string; count: string }>) {
  const qb: Record<string, any> = {};
  const chain = () => qb;
  qb.select = vi.fn(chain);
  qb.addSelect = vi.fn(chain);
  qb.where = vi.fn(chain);
  qb.groupBy = vi.fn(chain);
  qb.getRawMany = vi.fn().mockResolvedValue(rows);
  return qb;
}

describe("GroupsService", () => {
  let service: GroupsService;

 beforeEach(() => {
    vi.clearAllMocks();
    createAndEmitMock.mockResolvedValue(undefined);
    attachEngagementStatsMock.mockResolvedValue({
      repostsCountMap: new Map(),
      userRepostedSet: new Set(),
      commentsCountMap: new Map(),
      viewsCountMap: new Map(),
      userViewedSet: new Set(),
    });
    service = new GroupsService();
  });

  describe("listGroups", () => {
    it("applies case-insensitive search pattern across name, slug, description and owner", async () => {
      const groupRow = {
        id: "g1",
        name: "Backend Guild",
        slug: "backend-guild",
        description: "Node & TS",
        avatarUrl: null,
        bannerUrl: null,
        ownerId: "u1",
        owner: { id: "u1", username: "dan", displayName: "Dan", avatarUrl: null },
        createdAt: new Date("2026-01-01"),
      };
      const qb = makeGroupQb([groupRow], 1);
      repos.group.createQueryBuilder.mockReturnValue(qb);
      repos.member.createQueryBuilder.mockReturnValue(
        makeMemberCountQb([{ groupId: "g1", count: "3" }]),
      );
      repos.member.find.mockResolvedValue([{ groupId: "g1", userId: "u1" }]);

      const res = await service.listGroups("u1", 1, 10, "  BACKEND  ");

      expect(qb.andWhere).toHaveBeenCalledWith(
        expect.stringContaining("owner.displayName"),
        { pattern: "%backend%" },
      );
      expect(res.items[0]).toMatchObject({
        id: "g1",
        membersCount: 3,
        isMember: true,
        isOwner: true,
      });
      expect(res.meta).toEqual({
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        hasMore: false,
      });
    });
  });

  describe("createGroup", () => {
    it("creates group and adds creator as owner member", async () => {
      const res = await service.createGroup("u1", {
        name: "Core Rust",
        description: "",
      });

      expect(repos.group.save).toHaveBeenCalledTimes(1);
      expect(repos.member.create).toHaveBeenCalledWith({
        groupId: "group-1",
        userId: "u1",
        role: "owner",
      });
      expect(res).toMatchObject({
        ownerId: "u1",
        description: null,
        membersCount: 1,
        isMember: true,
        isOwner: true,
      });
    });
  });

  describe("updateGroup", () => {
    it("throws 404 when group does not exist", async () => {
      repos.group.findOne.mockResolvedValue(null);
      await expect(
        service.updateGroup("missing", "u1", { name: "New" }),
      ).rejects.toMatchObject({ statusCode: 404 });
    });

    it("throws 403 when user is not the owner", async () => {
      repos.group.findOne.mockResolvedValue({
        id: "g1",
        ownerId: "owner-1",
        members: [],
      });
      await expect(
        service.updateGroup("g1", "other-user", { name: "Hack" }),
      ).rejects.toMatchObject({ statusCode: 403 });
    });
  });

  describe("joinGroup & leaveGroup", () => {
    it("returns alreadyMember=true when user already belongs to group", async () => {
      repos.group.findOne.mockResolvedValue({ id: "g1", ownerId: "owner-1" });
      repos.member.findOne.mockResolvedValue({ id: "m1" });

      const res = await service.joinGroup("g1", "u2");
      expect(res).toEqual({
        alreadyMember: true,
        message: "Already a member",
        isMember: true,
      });
      expect(repos.member.save).not.toHaveBeenCalled();
    });

    it("prevents owner from leaving their own group", async () => {
      repos.group.findOne.mockResolvedValue({ id: "g1", ownerId: "u1" });

      await expect(service.leaveGroup("g1", "u1")).rejects.toBeInstanceOf(
        ApiError,
      );
      await expect(service.leaveGroup("g1", "u1")).rejects.toMatchObject({
        statusCode: 400,
      });
    });
  });

  describe("createGroupPost", () => {
    it("rejects non-owner with 403", async () => {
      repos.group.findOne.mockResolvedValue({ id: "g1", ownerId: "owner-1" });
      await expect(
        service.createGroupPost("g1", "u2", { content: "Hi" }),
      ).rejects.toMatchObject({ statusCode: 403 });
    });

    it("saves post, emits socket event and notifies subscribers excluding author", async () => {
      const group = {
        id: "g1",
        name: "Devs",
        slug: "devs",
        avatarUrl: null,
        ownerId: "u1",
      };
      repos.group.findOne.mockResolvedValue(group);
      repos.post.save.mockResolvedValue({
        id: "p1",
        content: "Release!",
        imageUrl: null,
        authorId: "u1",
        groupId: "g1",
        postedAsGroup: true,
        createdAt: new Date("2026-01-01"),
      });
      repos.post.findOne.mockResolvedValue(null);
      repos.member.find.mockResolvedValue([
        { userId: "u1" },
        { userId: "u2" },
        { userId: "u2" },
        { userId: "u3" },
      ]);

      const post = await service.createGroupPost("g1", "u1", {
        content: "Release!",
      });

      expect(post.postedAsGroup).toBe(true);
      expect(toMock).toHaveBeenCalledTimes(2);
      expect(toMock).toHaveBeenCalledWith("user:u2");
      expect(toMock).toHaveBeenCalledWith("user:u3");
      expect(createAndEmitMock).toHaveBeenCalledTimes(2);
    });
  });
});