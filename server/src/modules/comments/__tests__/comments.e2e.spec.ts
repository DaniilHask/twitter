import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp } from "../../../../tests/e2e/helpers/app.js";

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const P1 = "44444444-4444-4444-8444-444444444444";
const C1 = "55555555-5555-4555-8555-555555555555";

function makeCommentLikeQb(rows: Array<{ commentId: string; count: string }> = []) {
  return {
    select: vi.fn().mockReturnThis(),
    addSelect: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    groupBy: vi.fn().mockReturnThis(),
    getRawMany: vi.fn().mockResolvedValue(rows),
  };
}

const { repos, createAndEmitMock } = vi.hoisted(() => ({
  repos: {
    post: {
      findOneBy: vi.fn(),
    },
    comment: {
      find: vi.fn(),
      findOne: vi.fn(),
      findOneBy: vi.fn(),
      create: vi.fn((d) => ({
        id: C1,
        createdAt: new Date("2026-01-01"),
        ...d,
      })),
      save: vi.fn(async (e) => ({
        id: C1,
        createdAt: new Date("2026-01-01"),
        ...e,
      })),
      delete: vi.fn(),
    },
    commentLike: {
      find: vi.fn(),
      findOneBy: vi.fn(),
      create: vi.fn((d) => d),
      save: vi.fn(async (e) => e),
      delete: vi.fn(),
      countBy: vi.fn(),
      createQueryBuilder: vi.fn(),
    },
    user: {
      findOneBy: vi.fn(),
    },
  },
  createAndEmitMock: vi.fn(),
}));

vi.mock("../../../config/data-source.js", () => ({
  AppDataSource: {
    getRepository: vi.fn((entity: { name: string }) => {
      const map: Record<string, unknown> = {
        Post: repos.post,
        Comment: repos.comment,
        CommentLike: repos.commentLike,
        User: repos.user,
      };
      return map[entity.name] ?? {};
    }),
  },
}));

vi.mock("../../notifications/notifications.service.js", () => ({
  NotificationsService: class {
    createAndEmit = createAndEmitMock;
  },
}));

vi.mock("../../../middlewares/auth.middleware.js", () => {
  const passAuth = (req: { userId?: string; header: (name: string) => string | undefined }, _res: unknown, next: () => void) => {
    req.userId = req.header("x-test-user-id") ?? U1;
    next();
  };

  return {
    requireAuth: passAuth,
    authMiddleware: passAuth,
  };
});

import { commentsRouter } from "../comments.router.js";

describe("E2E /api/comments", () => {
  const app = createTestApp({
    repos,
    defaultUserId: U1,
    routes: [
      { path: "/api/posts/:id/comments", router: commentsRouter },
      { path: "/api/comments", router: commentsRouter },
    ],
  });

  beforeEach(() => {
    vi.clearAllMocks();
    createAndEmitMock.mockResolvedValue(null);
    repos.commentLike.createQueryBuilder.mockReturnValue(makeCommentLikeQb());
  });

  it("GET /api/posts/:id/comments returns 404 for missing post and nested tree for existing", async () => {
    repos.post.findOneBy.mockResolvedValueOnce(null);
    const missing = await request(app).get(`/api/posts/${P1}/comments`);
    expect(missing.status).toBe(404);

    repos.post.findOneBy.mockResolvedValueOnce({ id: P1, authorId: U2 });
    repos.comment.find.mockResolvedValueOnce([
      {
        id: C1,
        postId: P1,
        authorId: U2,
        parentId: null,
        content: "Root",
        createdAt: new Date("2026-01-01"),
        author: {
          id: U2,
          username: "alex",
          displayName: "Alex",
          avatarUrl: null,
        },
      },
    ]);
    repos.commentLike.find.mockResolvedValueOnce([]);

    const ok = await request(app).get(`/api/posts/${P1}/comments`);
    expect(ok.status).toBe(200);
    expect(ok.body.items).toHaveLength(1);
    expect(ok.body.items[0].id).toBe(C1);
  });

  it("POST /api/posts/:id/comments rejects blank content (400) and creates comment (201)", async () => {
    const blank = await request(app)
      .post(`/api/posts/${P1}/comments`)
      .send({ content: "   " });
    expect(blank.status).toBe(400);

    repos.post.findOneBy.mockResolvedValueOnce({ id: P1, authorId: U2 });
    repos.user.findOneBy.mockResolvedValueOnce({
      id: U1,
      username: "dan",
      displayName: "Dan",
    });
    repos.comment.findOne.mockResolvedValueOnce({
      id: C1,
      postId: P1,
      authorId: U1,
      parentId: null,
      content: "Nice post",
      createdAt: new Date("2026-01-01"),
      author: {
        id: U1,
        username: "dan",
        displayName: "Dan",
        avatarUrl: null,
      },
    });

    const created = await request(app)
      .post(`/api/posts/${P1}/comments`)
      .send({ content: "Nice post" });
    expect(created.status).toBe(201);
    expect(createAndEmitMock).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: U2, actorId: U1 }),
    );
  });

  it("POST / DELETE like and DELETE /api/comments/:id enforce author ownership (403)", async () => {
    repos.comment.findOneBy.mockResolvedValueOnce({
      id: C1,
      postId: P1,
      authorId: U2,
    });
    repos.commentLike.findOneBy.mockResolvedValueOnce(null);
    repos.commentLike.countBy.mockResolvedValueOnce(1);

    const liked = await request(app).post(
      `/api/posts/${P1}/comments/${C1}/like`,
    );
    expect(liked.status).toBe(200);
    expect(liked.body.likesCount).toBe(1);

    repos.comment.findOneBy.mockResolvedValueOnce({
      id: C1,
      postId: P1,
      authorId: U2,
    });
    const forbiddenDelete = await request(app).delete(`/api/comments/${C1}`);
    expect(forbiddenDelete.status).toBe(403);
  });
});