import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp } from "../../../../tests/e2e/helpers/app.js";

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const G1 = "33333333-3333-4333-8333-333333333333";

const { repos, emitMock, toMock, createAndEmitMock } = vi.hoisted(() => {
  const emitMock = vi.fn();
  const toMock = vi.fn(() => ({ emit: emitMock }));
  const createAndEmitMock = vi.fn();
  const repos = {
    group: {
      findOne: vi.fn(),
      create: vi.fn((d) => ({
        id: G1,
        createdAt: new Date("2026-01-01"),
        ...d,
      })),
      save: vi.fn(async (e) => ({
        id: G1,
        createdAt: new Date("2026-01-01"),
        ...e,
      })),
      createQueryBuilder: vi.fn(),
    },
    groupPost: {
      find: vi.fn(),
      findOne: vi.fn(),
      create: vi.fn((d) => ({
        id: "gp-1",
        createdAt: new Date("2026-01-01"),
        ...d,
      })),
      save: vi.fn(async (e) => ({
        id: "gp-1",
        createdAt: new Date("2026-01-01"),
        ...e,
      })),
    },
    groupMember: {
      findOne: vi.fn(),
      find: vi.fn(),
      create: vi.fn((d) => d),
      save: vi.fn(async (e) => e),
      delete: vi.fn(),
      createQueryBuilder: vi.fn(),
    },
    user: {
      findOneBy: vi.fn(),
    },
    like: {
      find: vi.fn(),
      findOne: vi.fn(),
      findOneBy: vi.fn(),
      create: vi.fn((d) => d),
      save: vi.fn(async (e) => e),
      delete: vi.fn(),
      countBy: vi.fn(),
    },
    follow: {
      find: vi.fn(),
      findOne: vi.fn(),
      findOneBy: vi.fn(),
      create: vi.fn((d) => d),
      save: vi.fn(async (e) => e),
      delete: vi.fn(),
      countBy: vi.fn(),
    },
    postView: {
      find: vi.fn(),
      findOne: vi.fn(),
      findOneBy: vi.fn(),
      create: vi.fn((d) => d),
      save: vi.fn(async (e) => e),
      delete: vi.fn(),
      countBy: vi.fn(),
    },
    repost: {
      find: vi.fn(),
      findOne: vi.fn(),
      findOneBy: vi.fn(),
      create: vi.fn((d) => d),
      save: vi.fn(async (e) => e),
      delete: vi.fn(),
      countBy: vi.fn(),
    },
    comment: {
      find: vi.fn(),
      findOne: vi.fn(),
      findOneBy: vi.fn(),
      create: vi.fn((d) => d),
      save: vi.fn(async (e) => e),
      delete: vi.fn(),
      countBy: vi.fn(),
    },
  };

  return { repos, emitMock, toMock, createAndEmitMock };
});
vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    getRepository: vi.fn((entity: { name: string }) => {
      const map: Record<string, any> = {
        Group: repos.group,
        GroupPost: repos.groupPost,
        User: repos.user,
        Post: repos.groupPost,
        Like: repos.like,
        Follow: repos.follow,
        PostView: repos.postView,
        Repost: repos.repost,
        Comment: repos.comment,
        GroupMember: repos.groupMember,
      };
      const repo = map[entity?.name];
      if (!repo) {
        throw new Error(`Unexpected entity: ${entity?.name}`);
      }
      return repo;
    }),
  },
}));

vi.mock("../../../socket.js", () => ({
  io: { to: toMock, emit: emitMock },
  getIO: vi.fn(() => ({ to: toMock, emit: emitMock })),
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

import { groupsRouter } from "../groups.router.js";

function makeGroupsQb(groups: any[], total: number) {
  const qb: Record<string, any> = {};
  const chain = () => qb;
  qb.select = vi.fn(chain);
  qb.addSelect = vi.fn(chain);
  qb.leftJoin = vi.fn(chain);
  qb.leftJoinAndSelect = vi.fn(chain);
  qb.where = vi.fn(chain);
  qb.andWhere = vi.fn(chain);
  qb.orWhere = vi.fn(chain);
  qb.groupBy = vi.fn(chain);
  qb.setParameter = vi.fn(chain);
  qb.orderBy = vi.fn(chain);
  qb.addOrderBy = vi.fn(chain);
  qb.skip = vi.fn(chain);
  qb.take = vi.fn(chain);
  qb.offset = vi.fn(chain);
  qb.limit = vi.fn(chain);
  qb.distinct = vi.fn(chain);
  qb.getCount = vi.fn().mockResolvedValue(total);
  qb.getMany = vi.fn().mockResolvedValue(groups);
  qb.getRawOne = vi.fn().mockResolvedValue(null);
  qb.getRawMany = vi.fn().mockResolvedValue([]);
  qb.getRawAndEntities = vi
    .fn()
    .mockResolvedValue({ entities: groups, raw: [] });
  qb.getManyAndCount = vi.fn().mockResolvedValue([groups, total]);
  return qb;
}

describe("E2E /api/groups", () => {
  const app = createTestApp({
    repos,
    defaultUserId: U1,
    routes: [{ path: "/api/groups", router: groupsRouter }],
  });

  beforeEach(() => {
    vi.clearAllMocks();
    createAndEmitMock.mockResolvedValue(null);
    repos.groupMember.createQueryBuilder.mockReturnValue(makeGroupsQb([], 0));
    repos.group.createQueryBuilder.mockReturnValue(makeGroupsQb([], 0));
  });

  it("GET /api/groups returns paginated groups list", async () => {
    repos.group.createQueryBuilder.mockReturnValueOnce(
      makeGroupsQb(
        [{ id: G1, name: "TS Devs", slug: "ts-devs", ownerId: U1 }],
        1,
      ),
    );
    repos.groupMember.find.mockResolvedValueOnce([{ groupId: G1 }]);

    const res = await request(app).get("/api/groups?page=1&limit=10&search=ts");
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].isMember).toBe(true);
  });

  it("POST /api/groups validates body and creates group (201)", async () => {
    const bad = await request(app).post("/api/groups").send({ name: "" });
    expect(bad.status).toBe(400);

    const res = await request(app)
      .post("/api/groups")
      .send({ name: "Backend Guild", description: "Node & TS" });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe("Backend Guild");
  });

  it("POST /api/groups/:id/join returns 200 for existing member and 201 for new", async () => {
    repos.group.findOne.mockResolvedValueOnce({ id: G1, ownerId: U2 });
    repos.groupMember.findOne.mockResolvedValueOnce({
      id: "gm-1",
      groupId: G1,
      userId: U1,
    });

    const existing = await request(app).post(`/api/groups/${G1}/join`);
    expect(existing.status).toBe(200);
    expect(existing.body).toMatchObject({
      isMember: true,
      message: "Already a member",
    });

    repos.group.findOne.mockResolvedValueOnce({ id: G1, ownerId: U2 });
    repos.groupMember.findOne.mockResolvedValueOnce(null);

    const joined = await request(app).post(`/api/groups/${G1}/join`);
    expect(joined.status).toBe(201);
    expect(joined.body).toMatchObject({ isMember: true });
  });

  it("POST /api/groups/:id/posts enforces owner rights (403) and emits event (201)", async () => {
    repos.group.findOne.mockResolvedValueOnce({
      id: G1,
      name: "Guild",
      ownerId: U2,
    });
    const forbidden = await request(app)
      .post(`/api/groups/${G1}/posts`)
      .send({ content: "Hello" });
    expect(forbidden.status).toBe(403);

    repos.group.findOne.mockResolvedValueOnce({
      id: G1,
      name: "Guild",
      ownerId: U1,
    });
    repos.groupMember.find.mockResolvedValueOnce([
      { userId: U1 },
      { userId: U2 },
    ]);
    repos.user.findOneBy.mockResolvedValueOnce({
      id: U1,
      username: "dan",
      displayName: "Dan",
    });

    const created = await request(app)
      .post(`/api/groups/${G1}/posts`)
      .send({ content: "Announcement" });
    expect(created.status).toBe(201);
    expect(emitMock).toHaveBeenCalledWith("group:post:new", expect.any(Object));
    expect(createAndEmitMock).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: U2, actorId: U1 }),
    );
  });
});
