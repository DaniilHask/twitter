import { Router } from "express";
import passport from "passport";
import type { User } from "../../entities/User.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { requireAuth } from "../../middlewares/auth.middleware.js";
import { createRateLimiter } from "../../middlewares/rate-limit.middleware.js";

export const authRouter = Router();
const authService = new AuthService();

const loginLimiter = createRateLimiter({
  keyPrefix: "auth:login",
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many login attempts. Try again in 15 minutes.",
});

const registerLimiter = createRateLimiter({
  keyPrefix: "auth:register",
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: "Too many registration attempts. Try again later.",
});

const passwordResetLimiter = createRateLimiter({
  keyPrefix: "auth:reset",
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: "Too many password reset requests. Try again later.",
});

authRouter.post("/register", registerLimiter, AuthController.register);
authRouter.post("/login", loginLimiter, AuthController.login);
authRouter.get("/me", requireAuth, AuthController.me);
authRouter.post("/logout", AuthController.logout);

authRouter.post("/verify-email", AuthController.verifyEmail);
authRouter.post(
  "/forgot-password",
  passwordResetLimiter,
  AuthController.forgotPassword,
);
authRouter.post(
  "/reset-password",
  passwordResetLimiter,
  AuthController.resetPassword,
);

authRouter.get("/google", passport.authenticate("google"));
authRouter.get(
  "/google/callback",
  passport.authenticate("google", {
    session: false,
    failureRedirect: `${process.env.CLIENT_URL}/login?error=google`,
  }),
  (req, res) => {
    const user = req.user as User;
    const token = authService.signAuthToken(user.id, user.tokenVersion, false);
    res.redirect(`${process.env.CLIENT_URL}/auth/callback#token=${token}`);
  },
);