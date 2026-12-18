import type { Response, NextFunction } from 'express';
import type { AuthRequest } from '../../middlewares/auth.middleware.js';
import { NotificationsService } from './notifications.service.js';

const notificationsService = new NotificationsService();

export class NotificationsController {
  static async list(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await notificationsService.getUserNotifications(req.userId!);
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