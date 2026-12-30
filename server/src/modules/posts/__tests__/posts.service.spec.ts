import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../../utils/ApiError.js";

const repos = {
  post: {
    create: vi.fn((d) => ({
      id: "p-new",
      createdAt: new Date("2026-01-01"),
      ...d,
    })),
    save: vi.fn(async (e) => ({
      id: "p-new",
      createdAt: new Date("2026-01-01"),
      ...e,
    })),
    findOne: vi.fn(),
    findOneBy: vi.fn(),
    find: vi.fn(),
    remove: vi.fn(),
    createQueryBuilder: vi.fn(),
  },
  follow: {
    find: vi.fn(),
  },
  like: {
    find: vi.fn(),
    findOneBy: vi.fn(),
    findAndCount: vi.fn(),
    create: vi.fn((d) => d),
    save: vi.fn(async (e) => e),
    delete: vi.fn(),
    createQueryBuilder: vi.fn(),
  },
  user: {
    find: vi.fn(),
  },
  view: {
    find: vi.fn(),
    findOneBy: vi.fn(),
    create: vi.fn((d) => d),
    save: vi.fn(async (e) => e),
    countBy: vi.fn(),
  },
  repost: {
    find: vi.fn(),
    findOneBy: vi.fn(),
    create: vi.fn((d) => d),
    save: vi.fn(async (e) => e),
    delete: vi.fn(),
    countBy: vi.fn(),
  },
  comment: {
    find: vi.fn(),
  },
};

const createAndEmitMock = vi.fn();
const emitMock = vi.fn();
const toMock = vi.fn(() => ({ emit: emitMock }));
const queryMock = vi.fn();

vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    query: (...args: any[]) => queryMock(...args),
    getRepository: vi.fn((entity: { name: string }) => {
      if (entity.name === "Post") return repos.post;
      if (entity.name === "Follow") return repos.follow;
      if (entity.name === "Like") return repos.like;
      if (entity.name === "User") return repos.user;
      if (entity.name === "PostView") return repos.view;
      if (entity.name === "Repost") return repos.repost;
      if (entity.name === "Comment") return repos.comment;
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

import { PostsService } from "../posts.service.js";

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

function makePostsQb(result: {
  getMany?: any[];
  getManyAndCount?: [any[], number];
}) {
  const qb: Record<string, any> = {};
  const chain = () => qb;
  qb.leftJoinAndSelect = vi.fn(chain);
  qb.where = vi.fn(chain);
  qb.orderBy = vi.fn(chain);
  qb.skip = vi.fn(chain);
  qb.take = vi.fn(chain);
  qb.getMany = vi.fn().mockResolvedValue(result.getMany ?? []);
  qb.getManyAndCount = vi
    .fn()
    .mockResolvedValue(result.getManyAndCount ?? [[], 0]);
  return qb;
}

describe("PostsService", () => {
  let service: PostsService;

  beforeEach(() => {
    vi.clearAllMocks();
    createAndEmitMock.mockResolvedValue(undefined);
    repos.repost.find.mockResolvedValue([]);
    repos.comment.find.mockResolvedValue([]);
    repos.view.find.mockResolvedValue([]);
    repos.like.createQueryBuilder.mockReturnValue(makeLikeCountQb([]));
    repos.like.find.mockResolvedValue([]);
    service = new PostsService();
  });

  describe("create", () => {
    it("creates post, emits to followers, and notifies non-follower mentions once", async () => {
      const author = {
        id: "u1",
        username: "dan",
        displayName: "Dan",
        avatarUrl: null,
      };
      repos.post.save.mockResolvedValueOnce({
        id: "p1",
        authorId: "u1",
        content: "Hi @u2 and @u3 #ts",
        createdAt: new Date("2026-01-01"),
      });
      repos.post.findOne.mockResolvedValueOnce({
        id: "p1",
        authorId: "u1",
        content: "Hi @u2 and @u3 #ts",
        createdAt: new Date("2026-01-01"),
        author,
      });
      repos.follow.find.mockResolvedValueOnce([{ followerId: "u2" }]);
      repos.user.find.mockResolvedValueOnce([
        { id: "u1", username: "dan" },
        { id: "u2", username: "u2" },
        { id: "u3", username: "u3" },
      ]);

      const formatted = await service.create("u1", {
        content: "Hi @u2 and @u3 #ts",
      });

      expect(formatted.id).toBe("p1");
      expect(toMock).toHaveBeenCalledWith("user:u2");
      expect(emitMock).toHaveBeenCalledWith(
        "post:new",
        expect.objectContaining({ id: "p1", isLiked: false }),
      );
      expect(createAndEmitMock).toHaveBeenCalledTimes(2);
      expect(createAndEmitMock).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ recipientId: "u2" }),
      );
      expect(createAndEmitMock).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ recipientId: "u3" }),
      );
    });
  });

  describe("getTrendingHashtags & getPostsByHashtag", () => {
    it("aggregates case-insensitive unique hashtags per post and sorts by count", async () => {
      repos.post.find.mockResolvedValueOnce([
        { id: "1", content: "#TS #ts #Rust" },
        { id: "2", content: "#ts #Go" },
        { id: "3", content: "#rust" },
      ]);

      const tags = await service.getTrendingHashtags(2);
      expect(tags).toEqual([
        { tag: "rust", count: 2 },
        { tag: "ts", count: 2 },
      ]);
    });

    it("filters candidates by exact extracted hashtag", async () => {
      const author = {
        id: "u1",
        username: "dan",
        displayName: "Dan",
        avatarUrl: null,
      };
      const qb = makePostsQb({
        getManyAndCount: [
          [{ id: "p1", content: "Love #ts", createdAt: new Date(), author }],
          1,
        ],
      });
      repos.post.createQueryBuilder.mockReturnValueOnce(qb);

      const res = await service.getPostsByHashtag("#TS", "u1", 1, 10);
      expect(qb.where).toHaveBeenCalledWith("post.content ~* :pattern", {
        pattern: "#ts(?![a-zA-Z0-9_а-яА-ЯёЁіІїЇєЄґҐ])",
      });
      expect(res.tag).toBe("ts");
      expect(res.items.map((i) => i.id)).toEqual(["p1"]);
      expect(res.meta.total).toBe(1);
    });
  });

  describe("getFeed & searchPosts", () => {
    it("merges authored posts and reposts sorted by date with pagination", async () => {
      const author = {
        id: "u1",
        username: "dan",
        displayName: "Dan",
        avatarUrl: null,
      };
      repos.follow.find.mockResolvedValueOnce([{ followingId: "u2" }]);

      queryMock.mockResolvedValueOnce([{ total: "2" }]);

      queryMock.mockResolvedValueOnce([
        {
          postId: "p2",
          sortDate: new Date("2026-01-05"),
          reposterId: "u2",
        },
        {
          postId: "p1",
          sortDate: new Date("2026-01-01"),
          reposterId: null,
        },
      ]);

      repos.post.find.mockResolvedValueOnce([
        { id: "p1", content: "Old", createdAt: new Date("2026-01-01"), author },
        {
          id: "p2",
          content: "Reposted",
          createdAt: new Date("2026-01-02"),
          author,
        },
      ]);

      repos.user.find.mockResolvedValueOnce([
        {
          id: "u2",
          username: "alex",
          displayName: "Alex",
          avatarUrl: null,
        },
      ]);

      const feed = await service.getFeed("u1", 1, 10);
      expect(feed.items.map((p) => p.id)).toEqual(["p2", "p1"]);
      expect(feed.items[0].repostedBy?.username).toBe("alex");
      expect(feed.items[1].repostedBy).toBeNull();
      expect(feed.meta.total).toBe(2);
    });

    it("delegates search starting with # to getPostsByHashtag", async () => {
      const expected = {
        tag: "react",
        items: [],
        meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
      };
      const spy = vi
        .spyOn(PostsService.prototype, "getPostsByHashtag")
        .mockResolvedValueOnce(expected);

      const res = await service.searchPosts("u1", 1, 10, "  #React ");

      expect(spy).toHaveBeenCalledWith("React", "u1", 1, 10);
      expect(res).toEqual(expected);
      spy.mockRestore();
    });
  });

  describe("delete, likePost, repostPost, recordView", () => {
    it("throws 404 when deleting missing post and 403 for non-author", async () => {
      repos.post.findOneBy.mockResolvedValueOnce(null);
      await expect(service.delete("missing", "u1")).rejects.toMatchObject({
        statusCode: 404,
      });

      repos.post.findOneBy.mockResolvedValue({ id: "p1", authorId: "owner" });
      const promise = service.delete("p1", "other");
      await Promise.all([
        expect(promise).rejects.toBeInstanceOf(ApiError),
        expect(promise).rejects.toMatchObject({ statusCode: 403 }),
      ]);
    });

    it("keeps likePost, repostPost and recordView idempotent", async () => {
      repos.post.findOneBy.mockResolvedValue({ id: "p1", authorId: "u1" });
      repos.like.findOneBy.mockResolvedValueOnce({ id: "l1" });
      expect(await service.likePost("p1", "u1")).toEqual({ liked: true });
      expect(repos.like.save).not.toHaveBeenCalled();

      repos.repost.findOneBy.mockResolvedValueOnce({ id: "r1" });
      repos.repost.countBy.mockResolvedValueOnce(4);
      expect(await service.repostPost("p1", "u1")).toEqual({
        reposted: true,
        repostsCount: 4,
      });
      expect(repos.repost.save).not.toHaveBeenCalled();

      repos.view.findOneBy.mockResolvedValueOnce({ id: "v1" });
      repos.view.countBy.mockResolvedValueOnce(12);
      expect(await service.recordView("p1", "u1")).toEqual({
        viewsCount: 12,
        hasViewed: true,
      });
      expect(repos.view.save).not.toHaveBeenCalled();
    });
  });
});
