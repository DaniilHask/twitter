import { describe, expect, it } from "vitest";
import {
  sendMessageSchema,
  userIdParamSchema,
} from "../messages.schema.js";

describe("messages.schema", () => {
  describe("userIdParamSchema", () => {
    it("accepts a valid UUID", () => {
      const id = "550e8400-e29b-41d4-a716-446655440000";
      expect(userIdParamSchema.parse({ userId: id })).toEqual({ userId: id });
    });

    it("rejects non-UUID values", () => {
      expect(() => userIdParamSchema.parse({ userId: "not-a-uuid" })).toThrow();
    });
  });

  describe("sendMessageSchema", () => {
    it("trims message content", () => {
      expect(sendMessageSchema.parse({ content: "  Hello  " })).toEqual({
        content: "Hello",
      });
    });

    it("rejects empty or >2000 character messages", () => {
      expect(() => sendMessageSchema.parse({ content: "   " })).toThrow();
      expect(() =>
        sendMessageSchema.parse({ content: "a".repeat(2001) }),
      ).toThrow();
    });
  });
});