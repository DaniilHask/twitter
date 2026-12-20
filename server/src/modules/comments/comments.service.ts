import { In } from "typeorm";
import { AppDataSource } from "../../config/data-source.js";
import { Comment } from "../../entities/Comment.js";
import { CommentLike } from "../../entities/CommentLike.js";
import { Post } from "../../entities/Post.js";
import { ApiError } from "../../utils/ApiError.js";
import type { CreateCommentDto } from "./comments.schema.js";
import { NotificationsService } from "../notifications/notifications.service.js";

export class CommentsService {
  private commentRepo = AppDataSource.getRepository(Comment);
  private commentLikeRepo = AppDataSource.getRepository(CommentLike);
  private postRepo = AppDataSource.getRepository(Post);
  private notificationsService = new NotificationsService();

  async getPostComments(postId: string, currentUserId?: string) {
    const post = await this.postRepo.findOneBy({ id: postId });
    if (!post) throw ApiError.notFound("Post not found");

    const all = await this.commentRepo.find({
      where: { postId },
      relations: { author: true },
      order: { createdAt: "ASC" },
    });

    const commentIds = all.map((c) => c.id);
    const likesCountMap = new Map<string, number>();
    const likedByMeSet = new Set<string>();

    if (commentIds.length > 0) {
      const [rawCounts, userLikes] = await Promise.all([
        this.commentLikeRepo
          .createQueryBuilder("like")
          .select("like.commentId", "commentId")
          .addSelect("COUNT(*)", "count")
          .where("like.commentId IN (:...commentIds)", { commentIds })
          .groupBy("like.commentId")
          .getRawMany<{ commentId: string; count: string }>(),
        currentUserId
          ? this.commentLikeRepo.find({
              where: {
                userId: currentUserId,
                commentId: In(commentIds),
              },
              select: { commentId: true },
            })
          : Promise.resolve([]),
      ]);

      for (const row of rawCounts) {
        likesCountMap.set(row.commentId, Number(row.count));
      }
      for (const like of userLikes) {
        likedByMeSet.add(like.commentId);
      }
    }

    const formatted = all.map((c) => ({
      id: c.id,
      postId: c.postId,
      parentId: c.parentId ?? null,
      content: c.content,
      createdAt: c.createdAt,
      likesCount: likesCountMap.get(c.id) ?? 0,
      isLiked: likedByMeSet.has(c.id),
      author: {
        id: c.author.id,
        username: c.author.username,
        displayName: c.author.displayName,
        avatarUrl: c.author.avatarUrl ?? null,
      },
      replies: [] as any[],
    }));

    const byId = new Map<string, any>();
    for (const item of formatted) {
      byId.set(item.id, item);
    }

    const roots: any[] = [];
    for (const item of formatted) {
      if (item.parentId && byId.has(item.parentId)) {
        byId.get(item.parentId).replies.push(item);
      } else {
        roots.push(item);
      }
    }

    return {
      items: roots,
      totalCount: all.length,
    };
  }

  async createComment(postId: string, authorId: string, dto: CreateCommentDto) {
    const trimmed = dto.content.trim();
    if (!trimmed) {
      throw ApiError.badRequest("Comment content is required");
    }

    const post = await this.postRepo.findOneBy({ id: postId });
    if (!post) throw ApiError.notFound("Post not found");

    let normalizedParentId: string | null = null;
    if (dto.parentId) {
      const parent = await this.commentRepo.findOneBy({
        id: dto.parentId,
        postId,
      });
      if (!parent) {
        throw ApiError.notFound("Parent comment not found");
      }
      normalizedParentId = parent.id;
    }

    const comment = this.commentRepo.create({
      postId,
      authorId,
      parentId: normalizedParentId,
      content: trimmed,
    });

    const saved = await this.commentRepo.save(comment);
    const full = await this.commentRepo.findOne({
      where: { id: saved.id },
      relations: { author: true },
    });
    if (post.authorId !== authorId) {
      await this.notificationsService.createAndEmit({
        recipientId: post.authorId,
        actorId: authorId,
        type: "COMMENT",
        message: "commented on your post",
        link: `/posts/${postId}`,
      });
    }


    return {
      id: full!.id,
      postId: full!.postId,
      parentId: full!.parentId ?? null,
      content: full!.content,
      createdAt: full!.createdAt,
      likesCount: 0,
      isLiked: false,
      author: {
        id: full!.author.id,
        username: full!.author.username,
        displayName: full!.author.displayName,
        avatarUrl: full!.author.avatarUrl ?? null,
      },
      replies: [],
    };
  }

  async likeComment(postId: string, commentId: string, userId: string) {
    const comment = await this.commentRepo.findOneBy({ id: commentId, postId });
    if (!comment) {
      throw ApiError.notFound("Comment not found");
    }

    const existing = await this.commentLikeRepo.findOneBy({
      commentId,
      userId,
    });
    if (!existing) {
      await this.commentLikeRepo.save(
        this.commentLikeRepo.create({ commentId, userId }),
      );
    }

    const likesCount = await this.commentLikeRepo.countBy({ commentId });
    return { commentId, isLiked: true, likesCount };
  }

  async unlikeComment(postId: string, commentId: string, userId: string) {
    const comment = await this.commentRepo.findOneBy({ id: commentId, postId });
    if (!comment) {
      throw ApiError.notFound("Comment not found");
    }

    await this.commentLikeRepo.delete({ commentId, userId });
    const likesCount = await this.commentLikeRepo.countBy({ commentId });
    return { commentId, isLiked: false, likesCount };
  }

  async deleteComment(commentId: string, userId: string) {
    const comment = await this.commentRepo.findOneBy({ id: commentId });
    if (!comment) {
      throw ApiError.notFound("Comment not found");
    }
    if (comment.authorId !== userId) {
      throw ApiError.forbidden("You can only delete your own comments");
    }

    const toDeleteIds = new Set<string>([comment.id]);
    let frontier = [comment.id];

    while (frontier.length > 0) {
      const children = await this.commentRepo.find({
        where: { parentId: In(frontier) },
        select: { id: true },
      });
      const nextFrontier: string[] = [];
      for (const ch of children) {
        if (!toDeleteIds.has(ch.id)) {
          toDeleteIds.add(ch.id);
          nextFrontier.push(ch.id);
        }
      }
      frontier = nextFrontier;
    }

    await this.commentRepo.delete({ id: In(Array.from(toDeleteIds)) });
    return {
      deletedIds: Array.from(toDeleteIds),
      deletedCount: toDeleteIds.size,
    };
  }
}
