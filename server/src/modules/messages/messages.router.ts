import { Router } from 'express';
import { MessagesController } from './messages.controller.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';

export const messagesRouter = Router();

messagesRouter.use(requireAuth);

messagesRouter.get('/', MessagesController.getConversations);
messagesRouter.get('/:userId', MessagesController.getChat);
messagesRouter.post('/:userId', MessagesController.send);