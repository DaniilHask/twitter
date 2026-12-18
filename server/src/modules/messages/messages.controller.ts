import type { Response, NextFunction } from 'express';
import type { AuthRequest } from '../../middlewares/auth.middleware.js';
import { MessagesService } from './messages.service.js';
import { sendMessageSchema, userIdParamSchema } from './messages.schema.js';

const messagesService = new MessagesService();

export class MessagesController {
  static async getConversations(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const list = await messagesService.getConversations(req.userId!);
      res.json(list);
    } catch (error) {
      next(error);
    }
  }

  static async getChat(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { userId } = userIdParamSchema.parse(req.params);
      const chat = await messagesService.getMessagesWithUser(
        req.userId!,
        userId,
      );
      res.json(chat);
    } catch (error) {
      next(error);
    }
  }

  static async send(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { userId } = userIdParamSchema.parse(req.params);
      const { content } = sendMessageSchema.parse(req.body);
      const message = await messagesService.sendMessage(
        req.userId!,
        userId,
        content,
      );
      res.status(201).json(message);
    } catch (error) {
      next(error);
    }
  }
}
