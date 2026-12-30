import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp } from "../../../../tests/e2e/helpers/app.js";

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const P1 = "44444444-4444-4444-8444-444444444444";

const postFixture = {
  id: P1,
  content: "Existing #ts",
  authorId: U2,
  createdAt: new Date("2026-01-01"),
  author: {
    id: U2,
    username: "alex",
    displayName: "Alex",
    avatarUrl: null,
  },
};

function makeQb(rows: unknown[] = [], total = rows.length) {
  const qb: Record<string, any> = {};
  const chain = () => qb;

  qb.select = vi.fn(chain);
  qb.addSelect = vi.fn(chain);
  qb.leftJoin = vi.fn(chain);
  qb.leftJoinAndSelect = vi.fn(chain);
  qb.innerJoin = vi.fn(chain);
  qb.where = vi.fn(chain);
  qb.andWhere = vi.fn(chain);
  qb.orWhere = vi.fn(chain);
  qb.groupBy = vi.fn(chain);
  qb.setParameter = vi.fn(chain);
  qb.orderBy = vi.fn(chain);
  qb.addOrderBy = vi.fn(chain);
  qb.skip = vi.fn(chain);
  qb.take = vi.fn(chain);

  qb.getCount = vi.fn().mockResolvedValue(total);
  qb.getMany = vi.fn().mockResolvedValue(rows);
  qb.getRawMany = vi.fn().mockResolvedValue([]);
  qb.getRawOne = vi.fn().mockResolvedValue(null);
  qb.getManyAndCount = vi.fn().mockResolvedValue([rows, total]);

  return qb;
}

const { repos, emitMock, toMock, createAndEmitMock, queryMock } = vi.hoisted(
  () => {
    const emitMock = vi.fn();
    const queryMock = vi.fn().mockResolvedValue([]);
    const toMock = vi.fn(() => ({ emit: emitMock }));
    const createAndEmitMock = vi.fn();

    const makeRepo = () => ({
      find: vi.fn().mockResolvedValue([]),
      findOne: vi.fn().mockResolvedValue(null),
      findOneBy: vi.fn().mockResolvedValue(null),
      findAndCount: vi.fn().mockResolvedValue([[], 0]),
      create: vi.fn((d) => d),
      save: vi.fn(async (e) => e),
      remove: vi.fn(async (e) => e),
      delete: vi.fn().mockResolvedValue({ affected: 1 }),
      countBy: vi.fn().mockResolvedValue(0),
      createQueryBuilder: vi.fn(),
    });

    const repos = {
      post: {
        ...makeRepo(),
        create: vi.fn((d) => ({
          id: P1,
          createdAt: new Date("2026-01-01"),
          ...d,
        })),
        save: vi.fn(async (e) => ({
          id: P1,
          createdAt: new Date("2026-01-01"),
          ...e,
        })),
      },
      user: makeRepo(),
      like: makeRepo(),
      follow: makeRepo(),
      postView: makeRepo(),
      repost: makeRepo(),
      comment: makeRepo(),
      bookmark: makeRepo(),
      commentLike: makeRepo(),
    };

    return { repos, emitMock, toMock, createAndEmitMock, queryMock };
  },
);

function setupPostLookup(post: Record<string, any> | null) {
  const targetId = post?.id ?? P1;

  repos.post.findOne.mockImplementation(async (opts?: any) => {
    const id = opts?.where?.id;
    return id === targetId ? post : null;
  });

  repos.post.findOneBy.mockImplementation(async (where?: any) => {
    const id = where?.id;
    return id === targetId ? post : null;
  });
}

vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    query: (...args: any[]) => queryMock(...args),
    getRepository: vi.fn((entity: { name: string }) => {
      const map: Record<string, any> = {
        Post: repos.post,
        User: repos.user,
        Like: repos.like,
        Follow: repos.follow,
        PostView: repos.postView,
        Repost: repos.repost,
        Comment: repos.comment,
        Bookmark: repos.bookmark,
        CommentLike: repos.commentLike,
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
  const passAuth = (
    req: {
      userId?: string;
      user?: { id: string; emailVerified?: boolean };
      header: (name: string) => string | undefined;
    },
    _res: unknown,
    next: () => void,
  ) => {
    const resolvedId = req.header("x-test-user-id") ?? U1;
    req.userId = resolvedId;
    req.user = { id: resolvedId, emailVerified: true };
    next();
  };

  const requireVerifiedEmail = (
    _req: unknown,
    _res: unknown,
    next: () => void,
  ) => {
    next();
  };

  return {
    requireAuth: passAuth,
    authMiddleware: passAuth,
    requireVerifiedEmail,
  };
});

import { postsRouter } from "../posts.router.js";

describe("E2E /api/posts", () => {
  const app = createTestApp({
    repos,
    defaultUserId: U1,
    routes: [{ path: "/api/posts", router: postsRouter }],
  });

  beforeEach(() => {
    vi.clearAllMocks();
    setupPostLookup(null);
    createAndEmitMock.mockResolvedValue(null);

    repos.post.createQueryBuilder.mockReturnValue(makeQb([], 0));
    repos.like.createQueryBuilder.mockReturnValue(makeQb([], 0));
    repos.repost.createQueryBuilder.mockReturnValue(makeQb([], 0));
    repos.comment.createQueryBuilder.mockReturnValue(makeQb([], 0));
    repos.postView.createQueryBuilder.mockReturnValue(makeQb([], 0));
    repos.commentLike.createQueryBuilder.mockReturnValue(makeQb([], 0));
    repos.follow.find.mockImplementation(async (opts?: any) => {
      if (opts?.where?.followingId === U1) {
        return [{ followerId: U2, followingId: U1 }];
      }
      return [];
    });
  });

  it("GET /api/posts/feed returns paginated feed", async () => {
    queryMock
      .mockResolvedValueOnce([{ total: "1" }])
      .mockResolvedValueOnce([
        { postId: P1, sortDate: new Date("2026-01-01"), reposterId: null },
      ]);
    repos.post.find.mockResolvedValueOnce([postFixture]);

    const res = await request(app).get("/api/posts/feed?page=1&limit=10");
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].id).toBe(P1);
  });

  it("GET /api/posts searches posts via query builder", async () => {
    repos.post.createQueryBuilder.mockReturnValueOnce(makeQb([postFixture], 1));

    const res = await request(app).get("/api/posts?page=1&limit=10&search=ts");
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].id).toBe(P1);
  });

  it("GET /api/posts/hashtags/trending returns hashtags", async () => {
    repos.post.find.mockResolvedValueOnce([
      {
        id: P1,
        content: "Ship #ts and #vitest",
        createdAt: new Date("2026-01-01"),
      },
    ]);

    const res = await request(app).get("/api/posts/hashtags/trending?limit=5");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { tag: "ts", count: 1 },
      { tag: "vitest", count: 1 },
    ]);
  });

  it("GET /api/posts/liked returns liked posts", async () => {
    repos.like.findAndCount.mockResolvedValueOnce([[{ post: postFixture }], 1]);

    const res = await request(app).get("/api/posts/liked?page=1&limit=10");
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].id).toBe(P1);
  });

  it("POST /api/posts validates body (400), creates post (201), and notifies followers", async () => {
    const invalid = await request(app).post("/api/posts").send({ content: "" });
    expect(invalid.status).toBe(400);

    const author = {
      id: U1,
      username: "dan",
      displayName: "Dan",
      avatarUrl: null,
    };
    setupPostLookup({
      id: P1,
      content: "First post",
      authorId: U1,
      createdAt: new Date("2026-01-01"),
      author,
    });
    repos.follow.find.mockResolvedValueOnce([
      { followerId: U2, followingId: U1 },
    ]);

    const created = await request(app)
      .post("/api/posts")
      .send({ content: "First post" });

    expect(created.status).toBe(201);
    expect(created.body.content).toBe("First post");
    expect(toMock).toHaveBeenCalledWith(`user:${U2}`);
    expect(emitMock).toHaveBeenCalledWith("post:new", expect.any(Object));
    expect(createAndEmitMock).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientId: U2,
        actorId: U1,
        type: "NEW_POST",
      }),
    );
  });

  it("POST /api/posts/:id/like toggles like state", async () => {
    setupPostLookup(postFixture);
    repos.like.findOneBy.mockResolvedValueOnce(null);

    const res = await request(app).post(`/api/posts/${P1}/like`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ liked: true });
    expect(repos.like.save).toHaveBeenCalledTimes(1);
  });

  it("DELETE /api/posts/:id enforces author ownership (403) and removes own post (204)", async () => {
    setupPostLookup({ ...postFixture, authorId: U2 });
    const forbidden = await request(app).delete(`/api/posts/${P1}`);
    expect(forbidden.status).toBe(403);

    const ownPost = { ...postFixture, authorId: U1 };
    setupPostLookup(ownPost);
    const deleted = await request(app).delete(`/api/posts/${P1}`);
    expect(deleted.status).toBe(204);
    expect(repos.post.remove).toHaveBeenCalledWith(ownPost);
  });
});
