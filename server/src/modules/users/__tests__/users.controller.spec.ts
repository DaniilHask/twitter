import { beforeEach, describe, expect, it, vi } from "vitest";

const usersServiceMocks = vi.hoisted(() => ({
  searchUsers: vi.fn(),
  getProfileByUsername: vi.fn(),
  updateProfile: vi.fn(),
  follow: vi.fn(),
  unfollow: vi.fn(),
  getFollowingList: vi.fn(),
}));

vi.mock("../users.service.js", () => ({
  UsersService: class {
    searchUsers = usersServiceMocks.searchUsers;
    getProfileByUsername = usersServiceMocks.getProfileByUsername;
    updateProfile = usersServiceMocks.updateProfile;
    follow = usersServiceMocks.follow;
    unfollow = usersServiceMocks.unfollow;
    getFollowingList = usersServiceMocks.getFollowingList;
  },
}));

import { UsersController } from "../users.controller.js";

function makeRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe("UsersController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("search parses query params and delegates to service", async () => {
    const payload = { items: [], meta: { page: 2, limit: 5 } };
    usersServiceMocks.searchUsers.mockResolvedValueOnce(payload);
    const res = makeRes();

    await UsersController.search(
      { query: { search: "dan", page: "2", limit: "5" } } as any,
      res,
      vi.fn(),
    );

    expect(usersServiceMocks.searchUsers).toHaveBeenCalledWith("dan", 2, 5);
    expect(res.json).toHaveBeenCalledWith(payload);
  });

  it("updateMe validates body, delegates to updateProfile, and forwards zod errors to next()", async () => {
    const updatedUser = { id: "u1", bio: "New bio" };
    usersServiceMocks.updateProfile.mockResolvedValueOnce(updatedUser);
    const res = makeRes();

    await UsersController.updateMe(
      { userId: "u1", body: { bio: "  New bio  " } } as any,
      res,
      vi.fn(),
    );

    expect(usersServiceMocks.updateProfile).toHaveBeenCalledWith("u1", {
      bio: "New bio",
    });
    expect(res.json).toHaveBeenCalledWith(updatedUser);

    const next = vi.fn();
    await UsersController.updateMe(
      { userId: "u1", body: { bio: "x".repeat(161) } } as any,
      makeRes(),
      next,
    );

    expect(usersServiceMocks.updateProfile).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("getProfile, follow, unfollow and getFollowing delegate properly", async () => {
    usersServiceMocks.getProfileByUsername.mockResolvedValueOnce({ username: "dan" });
    usersServiceMocks.follow.mockResolvedValueOnce({ following: true });
    usersServiceMocks.unfollow.mockResolvedValueOnce({ following: false });
    usersServiceMocks.getFollowingList.mockResolvedValueOnce([]);

    const res = makeRes();
    await UsersController.getProfile(
      { params: { username: "dan" }, userId: "u1" } as any,
      res,
      vi.fn(),
    );
    await UsersController.follow(
      { params: { id: "u2" }, userId: "u1" } as any,
      res,
      vi.fn(),
    );
    await UsersController.unfollow(
      { params: { id: "u2" }, userId: "u1" } as any,
      res,
      vi.fn(),
    );
    await UsersController.getFollowing(
      { params: { id: "u1" } } as any,
      res,
      vi.fn(),
    );

    expect(usersServiceMocks.getProfileByUsername).toHaveBeenCalledWith("dan", "u1");
    expect(usersServiceMocks.follow).toHaveBeenCalledWith("u1", "u2");
    expect(usersServiceMocks.unfollow).toHaveBeenCalledWith("u1", "u2");
    expect(usersServiceMocks.getFollowingList).toHaveBeenCalledWith("u1");
  });
});