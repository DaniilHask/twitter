import { Router } from 'express';
import { UsersController } from './users.controller.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';

export const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.get('/', UsersController.search);
usersRouter.patch('/me', UsersController.updateMe);
usersRouter.get('/:username', UsersController.getProfile);
usersRouter.post('/:id/follow', UsersController.follow);
usersRouter.delete('/:id/follow', UsersController.unfollow);
usersRouter.get('/:id/following', UsersController.getFollowing);