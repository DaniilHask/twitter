import { beforeEach, describe, expect, it, vi } from "vitest";

const commentServiceMocks = vi.hoisted(() => ({
  getPostComments: vi.fn(),
  createComment: vi.fn(),
  deleteComment: vi.fn(),
  likeComment: vi.fn(),
  unlikeComment: vi.fn(),
}));

vi.mock("../comments.service.js", () => ({
  CommentsService: class {
    getPostComments = commentServiceMocks.getPostComments;
    createComment = commentServiceMocks.createComment;
    deleteComment = commentServiceMocks.deleteComment;
    likeComment = commentServiceMocks.likeComment;
    unlikeComment = commentServiceMocks.unlikeComment;
  },
}));

import { CommentsController } from "../comments.controller.js";

function makeRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe("CommentsController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("listByPost supports both req.params.id and req.user.id fallback", async () => {
    const payload = { items: [], totalCount: 0 };
    commentServiceMocks.getPostComments.mockResolvedValueOnce(payload);
    const res = makeRes();

    await CommentsController.listByPost(
      { params: { id: "p1" }, user: { id: "u1" } } as any,
      res,
      vi.fn(),
    );

    expect(commentServiceMocks.getPostComments).toHaveBeenCalledWith(
      "p1",
      "u1",
    );
    expect(res.json).toHaveBeenCalledWith(payload);
  });

  it("create returns 201 and logs/forwards validation errors", async () => {
    const created = { id: "c1", content: "Hi" };
    commentServiceMocks.createComment.mockResolvedValueOnce(created);
    const res = makeRes();

    await CommentsController.create(
      {
        params: { postId: "p1" },
        userId: "u1",
        body: { content: "Hi" },
      } as any,
      res,
      vi.fn(),
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(created);

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const next = vi.fn();
    await CommentsController.create(
      { params: { postId: "p1" }, userId: "u1", body: { content: "" } } as any,
      makeRes(),
      next,
    );
    expect(next).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });

  it("remove, like and unlike delegate to service", async () => {
    commentServiceMocks.deleteComment.mockResolvedValueOnce({
      deletedCount: 1,
    });
    commentServiceMocks.likeComment.mockResolvedValueOnce({ isLiked: true });
    commentServiceMocks.unlikeComment.mockResolvedValueOnce({ isLiked: false });

    const res = makeRes();
    await CommentsController.remove(
      { params: { commentId: "c1" }, userId: "u1" } as any,
      res,
      vi.fn(),
    );
    expect(commentServiceMocks.deleteComment).toHaveBeenCalledWith("c1", "u1");

    await CommentsController.like(
      { params: { id: "p1", commentId: "c1" }, userId: "u1" } as any,
      res,
      vi.fn(),
    );
    expect(commentServiceMocks.likeComment).toHaveBeenCalledWith(
      "p1",
      "c1",
      "u1",
    );

    await CommentsController.unlike(
      { params: { postId: "p1", commentId: "c1" }, userId: "u1" } as any,
      res,
      vi.fn(),
    );
    expect(commentServiceMocks.unlikeComment).toHaveBeenCalledWith(
      "p1",
      "c1",
      "u1",
    );
  });
});
