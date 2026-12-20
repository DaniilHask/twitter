import { describe, expect, it } from "vitest";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "../auth.schema.js";

describe("auth.schema", () => {
  describe("registerSchema", () => {
    it("normalizes email and username and trims displayName", () => {
      const parsed = registerSchema.parse({
        email: "  Dan@Example.COM ",
        username: "  Dan_Dev ",
        displayName: "  Danylo  ",
        password: "secretPassword123",
      });

      expect(parsed).toEqual({
        email: "dan@example.com",
        username: "dan_dev",
        displayName: "Danylo",
        password: "secretPassword123",
      });
    });

    it("rejects invalid username characters or short password", () => {
      expect(() =>
        registerSchema.parse({
          email: "dan@example.com",
          username: "bad-name",
          displayName: "Dan",
          password: "secretPassword123",
        }),
      ).toThrow();

      expect(() =>
        registerSchema.parse({
          email: "dan@example.com",
          username: "dan_dev",
          displayName: "Dan",
          password: "short",
        }),
      ).toThrow();
    });
  });

  describe("loginSchema", () => {
    it("defaults rememberMe to false", () => {
      const parsed = loginSchema.parse({
        login: "  dan_dev ",
        password: "123",
      });
      expect(parsed).toEqual({
        login: "dan_dev",
        password: "123",
        rememberMe: false,
      });
    });
  });

  describe("forgotPasswordSchema & resetPasswordSchema", () => {
    it("validates email and token + newPassword", () => {
      expect(
        forgotPasswordSchema.parse({ email: "USER@EXAMPLE.COM" }).email,
      ).toBe("user@example.com");

      expect(() =>
        resetPasswordSchema.parse({ token: "", newPassword: "password123" }),
      ).toThrow();
    });
  });
});