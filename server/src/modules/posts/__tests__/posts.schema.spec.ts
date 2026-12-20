import { describe, expect, it } from "vitest";
import {
  createPostSchema,
  paginationQuerySchema,
} from "../posts.schema.js";

describe("posts.schema", () => {
  describe("createPostSchema", () => {
    it("trims content and accepts optional valid imageUrl", () => {
      const parsed = createPostSchema.parse({
        content: "  Hello KoVa #ts  ",
        imageUrl: "https://example.com/img.png",
      });
      expect(parsed).toEqual({
        content: "Hello KoVa #ts",
        imageUrl: "https://example.com/img.png",
      });
    });

    it("rejects empty content, >280 chars or invalid imageUrl", () => {
      expect(() => createPostSchema.parse({ content: "   " })).toThrow();
      expect(() =>
        createPostSchema.parse({ content: "a".repeat(281) }),
      ).toThrow();
      expect(() =>
        createPostSchema.parse({ content: "Ok", imageUrl: "not-a-url" }),
      ).toThrow();
    });
  });

  describe("paginationQuerySchema", () => {
    it("applies defaults and coerces numbers", () => {
      expect(paginationQuerySchema.parse({})).toEqual({
        page: 1,
        limit: 10,
      });
      expect(
        paginationQuerySchema.parse({
          page: "3",
          limit: "25",
          search: "  #node  ",
        }),
      ).toEqual({
        page: 3,
        limit: 25,
        search: "#node",
      });
    });

    it("rejects limit above 50", () => {
      expect(() => paginationQuerySchema.parse({ limit: 51 })).toThrow();
    });
  });
});