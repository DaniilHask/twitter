import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp } from "../../../../tests/e2e/helpers/app.js";

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";

const { repos, attachEngagementStatsMock } = vi.hoisted(() => ({
  repos: {
    user: {
      findOneBy: vi.fn(),
      save: vi.fn(async (e) => e),
      createQueryBuilder: vi.fn(),
    },
    follow: {
      countBy: vi.fn(),
      findOneBy: vi.fn(),
      find: vi.fn(),
      create: vi.fn((d) => d),
      save: vi.fn(async (e) => e),
      delete: vi.fn(),
    },
    post: { createQueryBuilder: vi.fn() },
    like: { find: vi.fn(), createQueryBuilder: vi.fn() },
    repost: { find: vi.fn() },
    comment: {},
    view: {},
  },
  attachEngagementStatsMock: vi.fn(),
}));

vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    getRepository: vi.fn((entity: any) => {
      const map: Record<string, any> = {
        User: repos.user,
        Follow: repos.follow,
        Post: repos.post,
        Like: repos.like,
        Repost: repos.repost,
        Comment: repos.comment,
        PostView: repos.view,
      };
      return map[entity.name];
    }),
  },
}));

vi.mock("../../posts/posts.service.js", () => ({
  PostsService: class {
    attachEngagementStats = attachEngagementStatsMock;
  },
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


import { usersRouter } from "../users.router.js";

function makeUsersQb(users: any[], total: number) {
  const qb: Record<string, any> = {};
  const chain = () => qb;
  qb.orderBy = vi.fn(chain);
  qb.addOrderBy = vi.fn(chain);
  qb.skip = vi.fn(chain);
  qb.take = vi.fn(chain);
  qb.where = vi.fn(chain);
  qb.getManyAndCount = vi.fn().mockResolvedValue([users, total]);
  return qb;
}

function makePostsQb(posts: any[]) {
  const qb: Record<string, any> = {};
  const chain = () => qb;
  qb.leftJoinAndSelect = vi.fn(chain);
  qb.where = vi.fn(chain);
  qb.andWhere = vi.fn(chain);
  qb.orderBy = vi.fn(chain);
  qb.getMany = vi.fn().mockResolvedValue(posts);
  return qb;
}

function makeLikeQb(rows: any[] = []) {
  const qb: Record<string, any> = {};
  const chain = () => qb;
  qb.select = vi.fn(chain);
  qb.addSelect = vi.fn(chain);
  qb.where = vi.fn(chain);
  qb.groupBy = vi.fn(chain);
  qb.getRawMany = vi.fn().mockResolvedValue(rows);
  return qb;
}

describe("E2E /api/users", () => {
  const app = createTestApp({
    repos,
    defaultUserId: U1,
    routes: [{ path: "/api/users", router: usersRouter }],
  });

  beforeEach(() => {
    vi.clearAllMocks();
    attachEngagementStatsMock.mockResolvedValue({
      repostsCountMap: new Map(),
      userRepostedSet: new Set(),
      commentsCountMap: new Map(),
      viewsCountMap: new Map(),
      userViewedSet: new Set(),
    });
    repos.like.createQueryBuilder.mockReturnValue(makeLikeQb([]));
    repos.like.find.mockResolvedValue([]);
  });

  it("GET /api/users returns paginated search results", async () => {
    repos.user.createQueryBuilder.mockReturnValueOnce(
      makeUsersQb(
        [
          {
            id: U1,
            username: "dan",
            displayName: "Dan",
            bio: null,
            avatarUrl: null,
          },
        ],
        1,
      ),
    );

    const res = await request(app).get("/api/users?search=dan&page=1&limit=10");

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.meta.total).toBe(1);
  });

  it("PATCH /api/users/me validates payload and updates profile", async () => {
    const user: any = { id: U1, username: "dan", displayName: "Dan", bio: "" };
    repos.user.findOneBy.mockResolvedValueOnce(user);

    const ok = await request(app)
      .patch("/api/users/me")
      .send({ displayName: "Danylo", bio: "TS dev" });

    expect(ok.status).toBe(200);
    expect(ok.body.displayName).toBe("Danylo");

    const bad = await request(app)
      .patch("/api/users/me")
      .send({ bio: "x".repeat(161) });

    expect(bad.status).toBe(400);
  });

  it("GET /api/users/:username returns 404 for unknown user and 200 for existing", async () => {
    repos.user.findOneBy.mockResolvedValueOnce(null);
    const missing = await request(app).get("/api/users/ghost");
    expect(missing.status).toBe(404);

    repos.user.findOneBy.mockResolvedValueOnce({
      id: U2,
      username: "alex",
      displayName: "Alex",
      bio: null,
      avatarUrl: null,
      bannerUrl: null,
      createdAt: new Date("2026-01-01"),
    });
    repos.follow.countBy.mockResolvedValueOnce(3).mockResolvedValueOnce(1);
    repos.follow.findOneBy.mockResolvedValueOnce(null);
    repos.post.createQueryBuilder.mockReturnValueOnce(makePostsQb([]));
    repos.repost.find.mockResolvedValueOnce([]);

    const found = await request(app).get("/api/users/alex");
    expect(found.status).toBe(200);
    expect(found.body.isOwnProfile).toBe(false);
  });

  it("POST / DELETE /api/users/:id/follow and GET /api/users/:id/following", async () => {
    repos.user.findOneBy.mockResolvedValueOnce({ id: U2 });
    repos.follow.findOneBy.mockResolvedValueOnce(null);

    const followRes = await request(app).post(`/api/users/${U2}/follow`);
    expect(followRes.status).toBe(200);
    expect(followRes.body).toEqual({ following: true });

    const unfollowRes = await request(app).delete(`/api/users/${U2}/follow`);
    expect(unfollowRes.status).toBe(200);
    expect(unfollowRes.body).toEqual({ following: false });

    repos.follow.find.mockResolvedValueOnce([
      { following: { id: U2, username: "alex", displayName: "Alex" } },
    ]);
    const listRes = await request(app).get(`/api/users/${U1}/following`);
    expect(listRes.status).toBe(200);
    expect(listRes.body[0].username).toBe("alex");
  });
});
