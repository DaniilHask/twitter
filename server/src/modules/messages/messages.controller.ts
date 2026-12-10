import type { Response, NextFunction } from 'express';
import type { AuthRequest } from '../../common/authMiddleware.js';
import { MessagesService } from './messages.service.js';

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
      const chat = await messagesService.getMessagesWithUser(
        req.userId!,
        String(req.params.userId),
      );
      res.json(chat);
    } catch (error) {
      next(error);
    }
  }

  static async send(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const message = await messagesService.sendMessage(
        req.userId!,
        String(req.params.userId),
        String(req.body.content || ''),
      );
      res.status(201).json(message);
    } catch (error) {
      next(error);
    }
  }
}