import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import type { AuthRequest } from '../../middlewares/auth.middleware.js';
import { NotificationsService } from './notifications.service.js';

const notificationsService = new NotificationsService();

const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(15),
});

export class NotificationsController {
    static async list(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { page, limit } = listNotificationsQuerySchema.parse(req.query);
      const data = await notificationsService.getUserNotifications(
        req.userId!,
        page,
        limit,
      );
      res.json(data);
    } catch (error) {
      next(error);
    }
  }

  static async readOne(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await notificationsService.markAsRead(
        String(req.params.id),
        req.userId!,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  static async readAll(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await notificationsService.markAllAsRead(req.userId!);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
}