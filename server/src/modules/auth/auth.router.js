import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { requireAuth } from '../../common/authMiddleware.js';
export const authRouter = Router();
authRouter.post('/register', AuthController.register);
authRouter.post('/login', AuthController.login);
authRouter.get('/me', requireAuth, AuthController.me);
authRouter.post('/logout', AuthController.logout);
//# sourceMappingURL=auth.router.js.map