import { describe, expect, it } from "vitest";
import {
  createGroupPostSchema,
  createGroupSchema,
  listGroupsQuerySchema,
  updateGroupSchema,
} from "../groups.schema.js";

describe("groups.schema", () => {
  describe("listGroupsQuerySchema", () => {
    it("applies defaults and trims search", () => {
      const parsed = listGroupsQuerySchema.parse({ search: "  backend  " });
      expect(parsed).toEqual({ page: 1, limit: 10, search: "backend" });
    });

    it("rejects limit above 50 or non-positive page", () => {
      expect(() => listGroupsQuerySchema.parse({ limit: 51 })).toThrow();
      expect(() => listGroupsQuerySchema.parse({ page: 0 })).toThrow();
    });
  });

  describe("createGroupSchema", () => {
    it("accepts valid group payload and trims strings", () => {
      const parsed = createGroupSchema.parse({
        name: "  KoVa Devs  ",
        description: "  TypeScript guild  ",
        avatarUrl: null,
      });
      expect(parsed.name).toBe("KoVa Devs");
      expect(parsed.description).toBe("TypeScript guild");
      expect(parsed.avatarUrl).toBeNull();
    });

    it("rejects empty name", () => {
      expect(() => createGroupSchema.parse({ name: "   " })).toThrow();
    });

    it("rejects group name longer than 80 characters", () => {
      expect(() => createGroupSchema.parse({ name: "a".repeat(81) })).toThrow();
    });

    it("rejects group post longer than 280 characters", () => {
      expect(() =>
        createGroupPostSchema.parse({ content: "a".repeat(281) }),
      ).toThrow();
    });
  });

  describe("updateGroupSchema", () => {
    it("allows partial updates", () => {
      expect(updateGroupSchema.parse({ description: "Updated" })).toEqual({
        description: "Updated",
      });
    });
  });

  describe("createGroupPostSchema", () => {
    it("requires non-empty content", () => {
      expect(() => createGroupPostSchema.parse({ content: "" })).toThrow();
      expect(
        createGroupPostSchema.parse({ content: "  Hello group  " }).content,
      ).toBe("Hello group");
    });

    it("rejects group name longer than 80 characters", () => {
      expect(() => createGroupSchema.parse({ name: "a".repeat(81) })).toThrow();
    });

    it("rejects group post longer than 280 characters", () => {
      expect(() =>
        createGroupPostSchema.parse({ content: "a".repeat(281) }),
      ).toThrow();
    });
  });
});
