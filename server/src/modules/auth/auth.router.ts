import { Router } from 'express';
import passport from 'passport';
import jwt from 'jsonwebtoken';
import type { User } from '../../entities/User.js';
import { AuthController } from './auth.controller.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';

export const authRouter = Router();

authRouter.post('/register', AuthController.register);
authRouter.post('/login', AuthController.login);
authRouter.get('/me', requireAuth, AuthController.me);
authRouter.post('/logout', AuthController.logout);

authRouter.post('/verify-email', AuthController.verifyEmail);
authRouter.post('/forgot-password', AuthController.forgotPassword);
authRouter.post('/reset-password', AuthController.resetPassword);

authRouter.get('/google', passport.authenticate('google'));
authRouter.get(
  '/google/callback',
  passport.authenticate('google', {
    session: false,
    failureRedirect: `${process.env.CLIENT_URL}/login?error=google`,
  }),
  (req, res) => {
    const user = req.user as User;
    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET!, { expiresIn: '7d' });
    res.redirect(`${process.env.CLIENT_URL}/auth/callback#token=${token}`);
  },
);