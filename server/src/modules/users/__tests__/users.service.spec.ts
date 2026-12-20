import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../../utils/ApiError.js";

const repos = {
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
  post: {
    createQueryBuilder: vi.fn(),
  },
  like: {
    find: vi.fn(),
    createQueryBuilder: vi.fn(),
  },
  repost: {
    find: vi.fn(),
  },
  comment: {},
  view: {},
};

const attachEngagementStatsMock = vi.fn();

vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    getRepository: vi.fn((entity: { name: string }) => {
      if (entity.name === "User") return repos.user;
      if (entity.name === "Follow") return repos.follow;
      if (entity.name === "Post") return repos.post;
      if (entity.name === "Like") return repos.like;
      if (entity.name === "Repost") return repos.repost;
      if (entity.name === "Comment") return repos.comment;
      if (entity.name === "PostView") return repos.view;
      throw new Error(`Unexpected entity: ${entity.name}`);
    }),
  },
}));

vi.mock("../../../modules/posts/posts.service.js", () => ({
  PostsService: class {
    attachEngagementStats = attachEngagementStatsMock;
  },
}));

import { UsersService } from "../users.service.js";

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

function makeOwnPostsQb(posts: any[]) {
  const qb: Record<string, any> = {};
  const chain = () => qb;
  qb.leftJoinAndSelect = vi.fn(chain);
  qb.where = vi.fn(chain);
  qb.andWhere = vi.fn(chain);
  qb.orderBy = vi.fn(chain);
  qb.getMany = vi.fn().mockResolvedValue(posts);
  return qb;
}

function makeLikeCountQb(rows: Array<{ postId: string; count: string }> = []) {
  const qb: Record<string, any> = {};
  const chain = () => qb;
  qb.select = vi.fn(chain);
  qb.addSelect = vi.fn(chain);
  qb.where = vi.fn(chain);
  qb.groupBy = vi.fn(chain);
  qb.getRawMany = vi.fn().mockResolvedValue(rows);
  return qb;
}

describe("UsersService", () => {
  let service: UsersService;

  beforeEach(() => {
    vi.clearAllMocks();
    attachEngagementStatsMock.mockResolvedValue({
      repostsCountMap: new Map(),
      userRepostedSet: new Set(),
      commentsCountMap: new Map(),
      viewsCountMap: new Map(),
      userViewedSet: new Set(),
    });
    repos.like.createQueryBuilder.mockReturnValue(makeLikeCountQb([]));
    repos.like.find.mockResolvedValue([]);
    service = new UsersService();
  });

  describe("searchUsers", () => {
    it("returns paginated users with hasMore flag", async () => {
      repos.user.createQueryBuilder.mockReturnValueOnce(
        makeUsersQb(
          [
            {
              id: "u1",
              username: "dan",
              displayName: "Dan",
              bio: null,
              avatarUrl: null,
            },
          ],
          3,
        ),
      );

      const res = await service.searchUsers("  dan ", 1, 2);
      expect(res.items).toHaveLength(1);
      expect(res.meta).toEqual({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
        hasMore: true,
      });
    });
  });

  describe("getProfileByUsername", () => {
    it("throws 404 when user does not exist", async () => {
      repos.user.findOneBy.mockResolvedValueOnce(null);
      await expect(
        service.getProfileByUsername("ghost", "u1"),
      ).rejects.toMatchObject({ statusCode: 404 });
    });

    it("merges own posts and external reposts without duplicates and flags isOwnProfile", async () => {
      const profileUser = {
        id: "u1",
        username: "dan",
        displayName: "Dan",
        bio: "Bio",
        avatarUrl: null,
        bannerUrl: null,
        createdAt: new Date("2026-01-01"),
      };
      const otherAuthor = {
        id: "u2",
        username: "alex",
        displayName: "Alex",
        avatarUrl: null,
      };

      repos.user.findOneBy.mockResolvedValueOnce(profileUser);
      repos.follow.countBy
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(2);
      repos.follow.findOneBy.mockResolvedValueOnce(null);
      repos.post.createQueryBuilder.mockReturnValueOnce(
        makeOwnPostsQb([
          {
            id: "p1",
            content: "Own",
            createdAt: new Date("2026-01-02"),
            author: profileUser,
          },
        ]),
      );
      repos.repost.find.mockResolvedValueOnce([
        {
          createdAt: new Date("2026-01-06"),
          user: profileUser,
          post: {
            id: "p2",
            content: "Reposted",
            createdAt: new Date("2026-01-01"),
            author: otherAuthor,
          },
        },
      ]);

      const profile = await service.getProfileByUsername("DAN", "u1");
      expect(profile.isOwnProfile).toBe(true);
      expect(profile.followersCount).toBe(5);
      expect(profile.followingCount).toBe(2);
      expect(profile.posts.map((p) => p.id)).toEqual(["p2", "p1"]);
      expect(profile.posts[0].repostedBy?.username).toBe("dan");
    });
  });

  describe("updateProfile", () => {
    it("rejects already taken username with 400", async () => {
      repos.user.findOneBy
        .mockResolvedValueOnce({ id: "u1", username: "old_name" })
        .mockResolvedValueOnce({ id: "u2", username: "taken_name" });

      const promise = service.updateProfile("u1", { username: "TAKEN_NAME" });
      await Promise.all([
        expect(promise).rejects.toBeInstanceOf(ApiError),
        expect(promise).rejects.toMatchObject({ statusCode: 400 }),
      ]);
    });

    it("updates bio, displayName and clears nullable avatarUrl", async () => {
      const user: any = {
        id: "u1",
        username: "dan",
        displayName: "Old",
        bio: "Old bio",
        avatarUrl: "https://example.com/a.png",
      };
      repos.user.findOneBy.mockResolvedValueOnce(user);

      const updated = await service.updateProfile("u1", {
        displayName: "New",
        bio: "New bio",
        avatarUrl: null,
      });

      expect(updated.displayName).toBe("New");
      expect(updated.bio).toBe("New bio");
      expect(updated.avatarUrl).toBeUndefined();
      expect(repos.user.save).toHaveBeenCalledWith(user);
    });
  });

  describe("follow, unfollow & getFollowingList", () => {
    it("prevents following yourself", async () => {
      await expect(service.follow("u1", "u1")).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it("does not duplicate existing follow and supports unfollow", async () => {
      repos.user.findOneBy.mockResolvedValueOnce({ id: "u2" });
      repos.follow.findOneBy.mockResolvedValueOnce({ id: "f1" });

      expect(await service.follow("u1", "u2")).toEqual({ following: true });
      expect(repos.follow.save).not.toHaveBeenCalled();

      expect(await service.unfollow("u1", "u2")).toEqual({ following: false });
      expect(repos.follow.delete).toHaveBeenCalledWith({
        followerId: "u1",
        followingId: "u2",
      });
    });

    it("maps following list to public summary objects", async () => {
      repos.follow.find.mockResolvedValueOnce([
        {
          following: {
            id: "u2",
            username: "alex",
            displayName: "Alex",
            bio: undefined,
            avatarUrl: undefined,
          },
        },
      ]);

      const list = await service.getFollowingList("u1");
      expect(list).toEqual([
        {
          id: "u2",
          username: "alex",
          displayName: "Alex",
          bio: null,
          avatarUrl: null,
        },
      ]);
    });
  });
});