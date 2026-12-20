import { describe, expect, it } from "vitest";
import {
  searchUsersQuerySchema,
  updateProfileSchema,
} from "../users.schema.js";

describe("users.schema", () => {
  describe("updateProfileSchema", () => {
    it("accepts valid partial profile update and nullable media URLs", () => {
      const parsed = updateProfileSchema.parse({
        displayName: "  Danylo  ",
        username: "  dan_dev ",
        bio: "  Backend & TS  ",
        avatarUrl: null,
        bannerUrl: "https://example.com/banner.png",
      });

      expect(parsed).toEqual({
        displayName: "Danylo",
        username: "dan_dev",
        bio: "Backend & TS",
        avatarUrl: null,
        bannerUrl: "https://example.com/banner.png",
      });
    });

    it("rejects invalid username, bio > 160 chars or bad URL", () => {
      expect(() =>
        updateProfileSchema.parse({ username: "bad-username" }),
      ).toThrow();
      expect(() =>
        updateProfileSchema.parse({ bio: "a".repeat(161) }),
      ).toThrow();
      expect(() =>
        updateProfileSchema.parse({ avatarUrl: "not-a-url" }),
      ).toThrow();
    });
  });

  describe("searchUsersQuerySchema", () => {
    it("applies defaults and coerces page/limit", () => {
      expect(searchUsersQuerySchema.parse({})).toEqual({ page: 1, limit: 10 });
      expect(
        searchUsersQuerySchema.parse({ search: "dan", page: "2", limit: "25" }),
      ).toEqual({ search: "dan", page: 2, limit: 25 });
    });
  });
});