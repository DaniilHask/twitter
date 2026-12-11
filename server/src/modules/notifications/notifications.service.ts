import { AppDataSource } from '../../config/data-source.js';
import { Notification, type NotificationType } from '../../entities/Notification.js';
import { getIO } from '../../socket.js';

export class NotificationsService {
  private notifRepo = AppDataSource.getRepository(Notification);

  async createAndEmit(params: {
    recipientId: string;
    actorId: string;
    type: NotificationType;
    message: string;
    link: string;
  }) {
    if (params.recipientId === params.actorId) return null;

    const created = this.notifRepo.create(params);
    const saved = await this.notifRepo.save(created);

    const full = await this.notifRepo.findOne({
      where: { id: saved.id },
      relations: { actor: true },
    });

    if (full) {
      const payload = {
        id: full.id,
        type: full.type,
        message: full.message,
        link: full.link,
        isRead: full.isRead,
        createdAt: full.createdAt,
        actor: {
          id: full.actor.id,
          username: full.actor.username,
          displayName: full.actor.displayName,
          avatarUrl: full.actor.avatarUrl ?? null,
        },
      };

      getIO().to(`user:${params.recipientId}`).emit('notification:new', payload);
      return payload;
    }

    return null;
  }

  async getUserNotifications(userId: string) {
    const items = await this.notifRepo.find({
      where: { recipientId: userId },
      relations: { actor: true },
      order: { createdAt: 'DESC' },
      take: 50,
    });

    const unreadCount = await this.notifRepo.countBy({
      recipientId: userId,
      isRead: false,
    });

    return {
      unreadCount,
      items: items.map((n) => ({
        id: n.id,
        type: n.type,
        message: n.message,
        link: n.link,
        isRead: n.isRead,
        createdAt: n.createdAt,
        actor: {
          id: n.actor.id,
          username: n.actor.username,
          displayName: n.actor.displayName,
          avatarUrl: n.actor.avatarUrl ?? null,
        },
      })),
    };
  }

  async markAsRead(notificationId: string, userId: string) {
    await this.notifRepo.update(
      { id: notificationId, recipientId: userId },
      { isRead: true },
    );
    return { success: true };
  }

  async markAllAsRead(userId: string) {
    await this.notifRepo.update(
      { recipientId: userId, isRead: false },
      { isRead: true },
    );
    return { success: true };
  }
}