import { AppDataSource } from "../../config/data-source.js";
import { Message } from "../../entities/Message.js";
import { User } from "../../entities/User.js";
import { ApiError } from "../../common/ApiError.js";
import { getIO } from "../../socket.js";
import { NotificationsService } from "../notifications/notifications.service.js";

export class MessagesService {
  private messageRepo = AppDataSource.getRepository(Message);
  private userRepo = AppDataSource.getRepository(User);
  private notificationsService = new NotificationsService();

  async getConversations(currentUserId: string) {
    const messages = await this.messageRepo.find({
      where: [{ senderId: currentUserId }, { receiverId: currentUserId }],
      relations: { sender: true, receiver: true },
      order: { createdAt: "DESC" },
    });

    const map = new Map<string, { partner: any; lastMessage: any }>();

    for (const msg of messages) {
      const partner =
        msg.senderId === currentUserId ? msg.receiver : msg.sender;
      if (!map.has(partner.id)) {
        map.set(partner.id, {
          partner: {
            id: partner.id,
            username: partner.username,
            displayName: partner.displayName,
            avatarUrl: partner.avatarUrl ?? null,
          },
          lastMessage: {
            id: msg.id,
            content: msg.content,
            senderId: msg.senderId,
            createdAt: msg.createdAt,
          },
        });
      }
    }

    return Array.from(map.values());
  }

  async getMessagesWithUser(currentUserId: string, partnerId: string) {
    const partner = await this.userRepo.findOneBy({ id: partnerId });
    if (!partner) {
      throw ApiError.notFound("User not found");
    }

    const messages = await this.messageRepo.find({
      where: [
        { senderId: currentUserId, receiverId: partnerId },
        { senderId: partnerId, receiverId: currentUserId },
      ],
      order: { createdAt: "ASC" },
    });

    return {
      partner: {
        id: partner.id,
        username: partner.username,
        displayName: partner.displayName,
        avatarUrl: partner.avatarUrl ?? null,
      },
      messages,
    };
  }

  async sendMessage(senderId: string, receiverId: string, content: string) {
    if (!content.trim()) {
      throw ApiError.badRequest("Message cannot be empty");
    }
    if (senderId === receiverId) {
      throw ApiError.badRequest("Cannot send message to yourself");
    }

    const receiver = await this.userRepo.findOneBy({ id: receiverId });
    if (!receiver) {
      throw ApiError.notFound("User not found");
    }

    const message = this.messageRepo.create({
      senderId,
      receiverId,
      content: content.trim(),
    });

    const saved = await this.messageRepo.save(message);

    const io = getIO();
    io.to(`user:${receiverId}`).emit("message:new", saved);
    io.to(`user:${senderId}`).emit("message:new", saved);
    const sender = await this.userRepo.findOneBy({ id: senderId });

    if (sender) {
      await this.notificationsService.createAndEmit({
        recipientId: receiverId,
        actorId: senderId,
        type: "NEW_MESSAGE",
        message: `New message from ${sender.displayName} (@${sender.username})`,
        link: `/messages?user=${senderId}`,
      });
    }
    return saved;
  }
}
