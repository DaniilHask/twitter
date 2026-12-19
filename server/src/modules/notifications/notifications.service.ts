import { AppDataSource } from "../../config/data-source.js";
import {
  Notification,
  type NotificationType,
} from "../../entities/Notification.js";
import { Group } from "../../entities/Group.js";
import { getIO } from "../../socket.js";

export interface NotificationGroupPayload {
  id: string;
  name: string;
  slug?: string | null;
  avatarUrl?: string | null;
}

export class NotificationsService {
  private notifRepo = AppDataSource.getRepository(Notification);
  private groupRepo = AppDataSource.getRepository(Group);

  private extractGroupIdFromLink(link: string): string | null {
    const match = link.match(/^\/groups\/([^/?#]+)/);
    return match ? match[1] : null;
  }

  private async attachGroups<
    T extends {
      type: NotificationType | string;
      link: string;
      actor: {
        id: string;
        username: string;
        displayName: string;
        avatarUrl?: string | null;
      };
    },
  >(items: T[]) {
    const groupIds = Array.from(
      new Set(
        items
          .filter(
            (n) => n.type === "NEW_GROUP_POST" || n.link.startsWith("/groups/"),
          )
          .map((n) => this.extractGroupIdFromLink(n.link))
          .filter((id): id is string => Boolean(id)),
      ),
    );

    const groupMap = new Map<string, NotificationGroupPayload>();

    if (groupIds.length > 0) {
      const groups = await this.groupRepo
        .createQueryBuilder("group")
        .where("group.id IN (:...groupIds)", { groupIds })
        .getMany();

      for (const g of groups) {
        groupMap.set(g.id, {
          id: g.id,
          name: g.name,
          slug: g.slug ?? null,
          avatarUrl: g.avatarUrl ?? null,
        });
      }
    }

    return items.map((n) => {
      const groupId = this.extractGroupIdFromLink(n.link);
      const group = groupId ? (groupMap.get(groupId) ?? null) : null;
      return {
        ...n,
        group,
      };
    });
  }

  async createAndEmit(params: {
    recipientId: string;
    actorId: string;
    type: NotificationType;
    message: string;
    link: string;
    group?: NotificationGroupPayload | null;
  }) {
    if (params.recipientId === params.actorId) return null;

    const { group: explicitGroup, ...dbParams } = params;
    const created = this.notifRepo.create(dbParams);
    const saved = await this.notifRepo.save(created);

    const full = await this.notifRepo.findOne({
      where: { id: saved.id },
      relations: { actor: true },
    });

    if (full) {
      const baseItem = {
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

      const [enriched] = await this.attachGroups([baseItem]);
      const payload = {
        ...enriched,
        group: explicitGroup !== undefined ? explicitGroup : enriched.group,
      };

      getIO()
        .to(`user:${params.recipientId}`)
        .emit("notification:new", payload);
      return payload;
    }

    return null;
  }

  async getUserNotifications(userId: string, page = 1, limit = 15) {
    const skip = (page - 1) * limit;

    const [[items, total], unreadCount] = await Promise.all([
      this.notifRepo.findAndCount({
        where: { recipientId: userId },
        relations: { actor: true },
        order: { createdAt: "DESC", id: "ASC" },
        skip,
        take: limit,
      }),
      this.notifRepo.countBy({
        recipientId: userId,
        isRead: false,
      }),
    ]);

    const mapped = items.map((n) => ({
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
    }));

    const enrichedItems = await this.attachGroups(mapped);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      unreadCount,
      items: enrichedItems,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page < totalPages,
      },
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
