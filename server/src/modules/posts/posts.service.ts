import { In } from "typeorm";
import { AppDataSource } from "../../config/data-source.js";
import { Post } from "../../entities/Post.js";
import { Follow } from "../../entities/Follow.js";
import { Like } from "../../entities/Like.js";
import { ApiError } from "../../common/ApiError.js";
import type { CreatePostDto } from "./posts.schema.js";
import { getIO } from "../../socket.js";
import { NotificationsService } from "../notifications/notifications.service.js";

export class PostsService {
  private postRepo = AppDataSource.getRepository(Post);
  private followRepo = AppDataSource.getRepository(Follow);
  private likeRepo = AppDataSource.getRepository(Like);
  private notificationsService = new NotificationsService();

  private async formatPosts(posts: Post[], currentUserId?: string) {
    if (posts.length === 0) return [];

    const postIds = posts.map((p) => p.id);

    const rawCounts = await this.likeRepo
      .createQueryBuilder("like")
      .select("like.postId", "postId")
      .addSelect("COUNT(*)", "count")
      .where("like.postId IN (:...postIds)", { postIds })
      .groupBy("like.postId")
      .getRawMany<{ postId: string; count: string }>();

    const countsMap = new Map<string, number>();
    for (const row of rawCounts) {
      countsMap.set(row.postId, Number(row.count));
    }

    const likedPostIds = new Set<string>();
    if (currentUserId) {
      const userLikes = await this.likeRepo.find({
        where: { userId: currentUserId, postId: In(postIds) },
      });
      for (const l of userLikes) {
        likedPostIds.add(l.postId);
      }
    }

    return posts.map((post) => ({
      id: post.id,
      content: post.content,
      imageUrl: post.imageUrl ?? null,
      createdAt: post.createdAt,
      postedAsGroup: Boolean((post as any).postedAsGroup),
      groupId: (post as any).groupId ?? null,
      group: (post as any).group
        ? {
            id: (post as any).group.id,
            name: (post as any).group.name,
            slug: (post as any).group.slug,
            avatarUrl: (post as any).group.avatarUrl ?? null,
            ownerId: (post as any).group.ownerId,
          }
        : null,
      author: {
        id: post.author.id,
        username: post.author.username,
        displayName: post.author.displayName,
        avatarUrl: post.author.avatarUrl ?? null,
      },
      likesCount: countsMap.get(post.id) ?? 0,
      isLiked: likedPostIds.has(post.id),
    }));
  }

  async create(authorId: string, dto: CreatePostDto) {
    const post = this.postRepo.create({
      authorId,
      content: dto.content,
      imageUrl: dto.imageUrl,
    });

    const saved = await this.postRepo.save(post);
    const fullPost = await this.postRepo.findOne({
      where: { id: saved.id },
      relations: { author: true },
    });

    const [formatted] = await this.formatPosts([fullPost!], authorId);
    const followers = await this.followRepo.find({
      where: { followingId: authorId },
    });
    const io = getIO();
    for (const f of followers) {
      io.to(`user:${f.followerId}`).emit("post:new", {
        ...formatted,
        isLiked: false,
      });

      await this.notificationsService.createAndEmit({
        recipientId: f.followerId,
        actorId: authorId,
        type: "NEW_POST",
        message: `${formatted.author.displayName} (@${formatted.author.username}) опублікував(ла) новий пост`,
        link: "/",
      });
    }

    return formatted;
  }

  async getFeed(userId: string, page: number, limit: number) {
    const follows = await this.followRepo.find({
      where: { followerId: userId },
    });
    const followingIds = follows.map((f) => f.followingId);
    const authorIds = [userId, ...followingIds];

    const [posts, total] = await this.postRepo.findAndCount({
      where: { authorId: In(authorIds) },
      relations: { author: true },
      order: { createdAt: "DESC" },
      skip: (page - 1) * limit,
      take: limit,
    });

    const items = await this.formatPosts(posts, userId);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async searchPosts(
    currentUserId: string,
    page: number,
    limit: number,
    search?: string,
  ) {
    const qb = this.postRepo
      .createQueryBuilder("post")
      .leftJoinAndSelect("post.author", "author")
      .orderBy("post.createdAt", "DESC")
      .skip((page - 1) * limit)
      .take(limit);

    if (search) {
      qb.where("post.content ILIKE :search", { search: `%${search}%` });
    }

    const [posts, total] = await qb.getManyAndCount();
    const items = await this.formatPosts(posts, currentUserId);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async delete(postId: string, currentUserId: string) {
    const post = await this.postRepo.findOneBy({ id: postId });
    if (!post) {
      throw ApiError.notFound("Post not found");
    }
    if (post.authorId !== currentUserId) {
      throw ApiError.forbidden("You can only delete your own posts");
    }

    await this.postRepo.remove(post);
  }

  async likePost(postId: string, userId: string) {
    const post = await this.postRepo.findOneBy({ id: postId });
    if (!post) {
      throw ApiError.notFound("Post not found");
    }

    const existing = await this.likeRepo.findOneBy({ postId, userId });
    if (!existing) {
      await this.likeRepo.save(this.likeRepo.create({ postId, userId }));
    }

    return { liked: true };
  }

  async unlikePost(postId: string, userId: string) {
    await this.likeRepo.delete({ postId, userId });
    return { liked: false };
  }

  async getLikedPosts(userId: string, page: number, limit: number) {
    const [likes, total] = await this.likeRepo.findAndCount({
      where: { userId },
      relations: {
        post: {
          author: true,
          group: true,
        },
      },
      order: { createdAt: "DESC" },
      skip: (page - 1) * limit,
      take: limit,
    });

    const posts = likes.map((l) => l.post);
    const items = await this.formatPosts(posts, userId);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
