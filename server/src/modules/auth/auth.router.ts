import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { requireAuth } from '../../common/authMiddleware.js';

export const authRouter = Router();

authRouter.post('/register', AuthController.register);
authRouter.post('/login', AuthController.login);
authRouter.get('/me', requireAuth, AuthController.me);
authRouter.post('/logout', AuthController.logout);

authRouter.post('/verify-email', AuthController.verifyEmail);
authRouter.post('/forgot-password', AuthController.forgotPassword);
authRouter.post('/reset-password', AuthController.resetPassword);