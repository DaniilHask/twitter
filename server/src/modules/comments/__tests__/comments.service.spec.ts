import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../../utils/ApiError.js";

const repos = {
  comment: {
    findOneBy: vi.fn(),
    findOne: vi.fn(),
    find: vi.fn(),
    create: vi.fn((d) => ({ id: "c-new", ...d })),
    save: vi.fn(async (e) => ({ id: "c-new", ...e })),
    delete: vi.fn(),
    createQueryBuilder: vi.fn(),
  },
  commentLike: {
    findOneBy: vi.fn(),
    find: vi.fn(),
    create: vi.fn((d) => d),
    save: vi.fn(async (e) => e),
    delete: vi.fn(),
    countBy: vi.fn(),
    createQueryBuilder: vi.fn(),
  },
  post: {
    findOneBy: vi.fn(),
  },
};

vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    getRepository: vi.fn((entity: { name: string }) => {
      if (entity.name === "Comment") return repos.comment;
      if (entity.name === "CommentLike") return repos.commentLike;
      if (entity.name === "Post") return repos.post;
      throw new Error(`Unexpected entity: ${entity.name}`);
    }),
  },
}));

vi.mock("../../notifications/notifications.service.js", () => ({
  NotificationsService: class {
    createAndEmit = vi.fn().mockResolvedValue(null);
  },
}));


import { CommentsService } from "../comments.service.js";

function makeLikeCountQb(rows: Array<{ commentId: string; count: string }>) {
  const qb: Record<string, any> = {};
  const chain = () => qb;
  qb.select = vi.fn(chain);
  qb.addSelect = vi.fn(chain);
  qb.where = vi.fn(chain);
  qb.groupBy = vi.fn(chain);
  qb.getRawMany = vi.fn().mockResolvedValue(rows);
  return qb;
}

describe("CommentsService", () => {
  let service: CommentsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new CommentsService();
  });

  describe("getPostComments", () => {
    it("throws 404 when post does not exist", async () => {
      repos.post.findOneBy.mockResolvedValueOnce(null);
      await expect(service.getPostComments("missing")).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it("builds nested replies tree with likesCount and isLiked", async () => {
      const author = {
        id: "u1",
        username: "dan",
        displayName: "Dan",
        avatarUrl: null,
      };
      repos.post.findOneBy.mockResolvedValueOnce({ id: "p1" });
      repos.comment.find.mockResolvedValueOnce([
        {
          id: "c1",
          postId: "p1",
          parentId: null,
          content: "Root",
          createdAt: new Date("2026-01-01"),
          author,
        },
        {
          id: "c2",
          postId: "p1",
          parentId: "c1",
          content: "Reply",
          createdAt: new Date("2026-01-02"),
          author,
        },
      ]);
      repos.commentLike.createQueryBuilder.mockReturnValueOnce(
        makeLikeCountQb([
          { commentId: "c1", count: "2" },
          { commentId: "c2", count: "1" },
        ]),
      );
      repos.commentLike.find.mockResolvedValueOnce([{ commentId: "c2" }]);

      const res = await service.getPostComments("p1", "u1");

      expect(res.totalCount).toBe(2);
      expect(res.items).toHaveLength(1);
      expect(res.items[0].id).toBe("c1");
      expect(res.items[0].likesCount).toBe(2);
      expect(res.items[0].isLiked).toBe(false);
      expect(res.items[0].replies).toHaveLength(1);
      expect(res.items[0].replies[0]).toMatchObject({
        id: "c2",
        likesCount: 1,
        isLiked: true,
      });
    });
  });

  describe("createComment", () => {
    it("throws 400 for whitespace-only content", async () => {
      await expect(
        service.createComment("p1", "u1", { content: "   " }),
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it("throws 404 when parent comment belongs to another post or does not exist", async () => {
      repos.post.findOneBy.mockResolvedValueOnce({ id: "p1" });
      repos.comment.findOneBy.mockResolvedValueOnce(null);

      await expect(
        service.createComment("p1", "u1", {
          content: "Reply",
          parentId: "wrong-parent",
        }),
      ).rejects.toMatchObject({ statusCode: 404 });
    });

    it("creates comment and returns formatted payload", async () => {
      const author = {
        id: "u1",
        username: "dan",
        displayName: "Dan",
        avatarUrl: null,
      };
      repos.post.findOneBy.mockResolvedValueOnce({ id: "p1" });
      repos.comment.save.mockResolvedValueOnce({
        id: "c10",
        postId: "p1",
        parentId: null,
        content: "Hello",
        createdAt: new Date("2026-01-01"),
      });
      repos.comment.findOne.mockResolvedValueOnce({
        id: "c10",
        postId: "p1",
        parentId: null,
        content: "Hello",
        createdAt: new Date("2026-01-01"),
        author,
      });

      const created = await service.createComment("p1", "u1", {
        content: "  Hello  ",
      });

      expect(created).toMatchObject({
        id: "c10",
        postId: "p1",
        content: "Hello",
        likesCount: 0,
        isLiked: false,
        replies: [],
      });
    });
  });

  describe("likeComment & unlikeComment", () => {
    it("does not duplicate existing like", async () => {
      repos.comment.findOneBy.mockResolvedValueOnce({ id: "c1", postId: "p1" });
      repos.commentLike.findOneBy.mockResolvedValueOnce({ id: "l1" });
      repos.commentLike.countBy.mockResolvedValueOnce(3);

      const res = await service.likeComment("p1", "c1", "u1");

      expect(repos.commentLike.save).not.toHaveBeenCalled();
      expect(res).toEqual({ commentId: "c1", isLiked: true, likesCount: 3 });
    });

    it("deletes like and returns updated count on unlike", async () => {
      repos.comment.findOneBy.mockResolvedValueOnce({ id: "c1", postId: "p1" });
      repos.commentLike.countBy.mockResolvedValueOnce(0);

      const res = await service.unlikeComment("p1", "c1", "u1");

      expect(repos.commentLike.delete).toHaveBeenCalledWith({
        commentId: "c1",
        userId: "u1",
      });
      expect(res).toEqual({ commentId: "c1", isLiked: false, likesCount: 0 });
    });
  });

  describe("deleteComment", () => {
    it("throws 403 when user is not the author", async () => {
      repos.comment.findOneBy.mockResolvedValue({
        id: "c1",
        authorId: "owner-1",
      });

      const promise = service.deleteComment("c1", "other");
      await Promise.all([
        expect(promise).rejects.toBeInstanceOf(ApiError),
        expect(promise).rejects.toMatchObject({ statusCode: 403 }),
      ]);
    });

    it("cascades deletion across nested replies", async () => {
      repos.comment.findOneBy.mockResolvedValueOnce({
        id: "c1",
        authorId: "u1",
      });
      repos.comment.find
        .mockResolvedValueOnce([{ id: "c2" }])
        .mockResolvedValueOnce([{ id: "c3" }])
        .mockResolvedValueOnce([]);

      const res = await service.deleteComment("c1", "u1");

      expect(res.deletedCount).toBe(3);
      expect(res.deletedIds).toEqual(expect.arrayContaining(["c1", "c2", "c3"]));
      expect(repos.comment.delete).toHaveBeenCalledTimes(1);
    });
  });
});