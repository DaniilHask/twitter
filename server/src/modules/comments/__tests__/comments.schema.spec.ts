import { describe, expect, it } from "vitest";
import { createCommentSchema } from "../comments.schema.js";

describe("comments.schema", () => {
  describe("createCommentSchema", () => {
    it("trims content and accepts optional parentId or null", () => {
      expect(
        createCommentSchema.parse({
          content: "  Nice post  ",
          parentId: "  c-1  ",
        }),
      ).toEqual({
        content: "Nice post",
        parentId: "c-1",
      });

      expect(
        createCommentSchema.parse({
          content: "Root comment",
          parentId: null,
        }),
      ).toEqual({
        content: "Root comment",
        parentId: null,
      });
    });

    it("rejects empty content or blank parentId", () => {
      expect(() => createCommentSchema.parse({ content: "   " })).toThrow();
      expect(() =>
        createCommentSchema.parse({ content: "Ok", parentId: "" }),
      ).toThrow();
    });
  });
});