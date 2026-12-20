import { beforeEach, describe, expect, it, vi } from "vitest";

const postServiceMocks = vi.hoisted(() => ({
  create: vi.fn(),
  getFeed: vi.fn(),
  searchPosts: vi.fn(),
  getTrendingHashtags: vi.fn(),
  getPostsByHashtag: vi.fn(),
  getLikedPosts: vi.fn(),
  delete: vi.fn(),
  likePost: vi.fn(),
  unlikePost: vi.fn(),
  repostPost: vi.fn(),
  unrepostPost: vi.fn(),
  recordView: vi.fn(),
}));

vi.mock("../posts.service.js", () => ({
  PostsService: class {
    create = postServiceMocks.create;
    getFeed = postServiceMocks.getFeed;
    searchPosts = postServiceMocks.searchPosts;
    getTrendingHashtags = postServiceMocks.getTrendingHashtags;
    getPostsByHashtag = postServiceMocks.getPostsByHashtag;
    getLikedPosts = postServiceMocks.getLikedPosts;
    delete = postServiceMocks.delete;
    likePost = postServiceMocks.likePost;
    unlikePost = postServiceMocks.unlikePost;
    repostPost = postServiceMocks.repostPost;
    unrepostPost = postServiceMocks.unrepostPost;
    recordView = postServiceMocks.recordView;
  },
}));

import { PostsController } from "../posts.controller.js";

function makeRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  res.end = vi.fn().mockReturnValue(res);
  return res;
}

describe("PostsController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("create returns 201 and forwards zod errors to next()", async () => {
    const created = { id: "p1", content: "Hi" };
    postServiceMocks.create.mockResolvedValueOnce(created);
    const res = makeRes();

    await PostsController.create(
      { userId: "u1", body: { content: "Hi" } } as any,
      res,
      vi.fn(),
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(created);

    const next = vi.fn();
    await PostsController.create(
      { userId: "u1", body: { content: "" } } as any,
      makeRes(),
      next,
    );
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("getTrendingHashtags falls back to 10 on invalid query limit", async () => {
    postServiceMocks.getTrendingHashtags.mockResolvedValueOnce([]);
    const res = makeRes();

    await PostsController.getTrendingHashtags(
      { query: { limit: "abc" } } as any,
      res,
      vi.fn(),
    );
    expect(postServiceMocks.getTrendingHashtags).toHaveBeenCalledWith(10);
    expect(res.json).toHaveBeenCalledWith([]);
  });

  it("getByHashtag decodes URI-encoded tag", async () => {
    postServiceMocks.getPostsByHashtag.mockResolvedValueOnce({ items: [] });
    const res = makeRes();

    await PostsController.getByHashtag(
      { params: { tag: "c%2B%2B" }, query: {}, userId: "u1" } as any,
      res,
      vi.fn(),
    );
    expect(postServiceMocks.getPostsByHashtag).toHaveBeenCalledWith(
      "c++",
      "u1",
      1,
      10,
    );
  });

  it("delete returns 204 and engagement methods delegate with id and userId", async () => {
    const res = makeRes();
    await PostsController.delete(
      { params: { id: "p1" }, userId: "u1" } as any,
      res,
      vi.fn(),
    );
    expect(postServiceMocks.delete).toHaveBeenCalledWith("p1", "u1");
    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.end).toHaveBeenCalled();

    await PostsController.like({ params: { id: "p1" }, userId: "u1" } as any, res, vi.fn());
    await PostsController.unlike({ params: { id: "p1" }, userId: "u1" } as any, res, vi.fn());
    await PostsController.repost({ params: { id: "p1" }, userId: "u1" } as any, res, vi.fn());
    await PostsController.unrepost({ params: { id: "p1" }, userId: "u1" } as any, res, vi.fn());
    await PostsController.view({ params: { id: "p1" }, userId: "u1" } as any, res, vi.fn());

    expect(postServiceMocks.likePost).toHaveBeenCalledWith("p1", "u1");
    expect(postServiceMocks.unlikePost).toHaveBeenCalledWith("p1", "u1");
    expect(postServiceMocks.repostPost).toHaveBeenCalledWith("p1", "u1");
    expect(postServiceMocks.unrepostPost).toHaveBeenCalledWith("p1", "u1");
    expect(postServiceMocks.recordView).toHaveBeenCalledWith("p1", "u1");
  });
});