import { Router } from 'express';
import { NotificationsController } from './notifications.controller.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get('/', NotificationsController.list);
notificationsRouter.patch('/read-all', NotificationsController.readAll);
notificationsRouter.patch('/:id/read', NotificationsController.readOne);