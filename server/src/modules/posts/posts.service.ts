import { In } from "typeorm";
import { AppDataSource } from "../../config/data-source.js";
import { Post } from "../../entities/Post.js";
import { Follow } from "../../entities/Follow.js";
import { Like } from "../../entities/Like.js";
import { User } from "../../entities/User.js";
import { PostView } from "../../entities/PostView.js";
import { Repost } from "../../entities/Repost.js";
import { Comment } from "../../entities/Comment.js";
import { ApiError } from "../../utils/ApiError.js";
import type { CreatePostDto } from "./posts.schema.js";
import { getIO } from "../../socket.js";
import { NotificationsService } from "../notifications/notifications.service.js";

const HASHTAG_REGEX = /#([a-zA-Z0-9_а-яА-ЯёЁіІїЇєЄґҐ]+)/g;

export class PostsService {
  private postRepo = AppDataSource.getRepository(Post);
  private followRepo = AppDataSource.getRepository(Follow);
  private likeRepo = AppDataSource.getRepository(Like);
  private userRepo = AppDataSource.getRepository(User);
  private viewRepo = AppDataSource.getRepository(PostView);
  private repostRepo = AppDataSource.getRepository(Repost);
  private commentRepo = AppDataSource.getRepository(Comment);
  private notificationsService = new NotificationsService();

  private extractHashtags(content: string): string[] {
    const matches = content.match(HASHTAG_REGEX) || [];
    return Array.from(
      new Set(matches.map((raw) => raw.slice(1).toLowerCase())),
    );
  }

  async attachEngagementStats(posts: Post[], currentUserId?: string) {
    const repostsCountMap = new Map<string, number>();
    const userRepostedSet = new Set<string>();
    const commentsCountMap = new Map<string, number>();
    const viewsCountMap = new Map<string, number>();
    const userViewedSet = new Set<string>();

    if (!posts.length) {
      return {
        repostsCountMap,
        userRepostedSet,
        commentsCountMap,
        viewsCountMap,
        userViewedSet,
      };
    }

    const postIds = posts.map((p) => p.id);

    const [allReposts, allComments, allViews] = await Promise.all([
      this.repostRepo.find({ where: { postId: In(postIds) } }),
      this.commentRepo.find({
        where: { postId: In(postIds) },
        select: { id: true, postId: true },
      }),
      this.viewRepo.find({ where: { postId: In(postIds) } }),
    ]);

    for (const r of allReposts) {
      repostsCountMap.set(r.postId, (repostsCountMap.get(r.postId) ?? 0) + 1);
      if (currentUserId && r.userId === currentUserId) {
        userRepostedSet.add(r.postId);
      }
    }

    for (const c of allComments) {
      commentsCountMap.set(c.postId, (commentsCountMap.get(c.postId) ?? 0) + 1);
    }

    for (const v of allViews) {
      viewsCountMap.set(v.postId, (viewsCountMap.get(v.postId) ?? 0) + 1);
      if (currentUserId && v.userId === currentUserId) {
        userViewedSet.add(v.postId);
      }
    }

    return {
      repostsCountMap,
      userRepostedSet,
      commentsCountMap,
      viewsCountMap,
      userViewedSet,
    };
  }

  private async formatPosts(
    posts: Post[],
    currentUserId?: string,
    repostedByMap?: Map<
      string,
      {
        id: string;
        username: string;
        displayName: string;
        avatarUrl: string | null;
      }
    >,
  ) {
    if (posts.length === 0) return [];

    const postIds = posts.map((p) => p.id);

    const [rawCounts, engagementStats] = await Promise.all([
      this.likeRepo
        .createQueryBuilder("like")
        .select("like.postId", "postId")
        .addSelect("COUNT(*)", "count")
        .where("like.postId IN (:...postIds)", { postIds })
        .groupBy("like.postId")
        .getRawMany<{ postId: string; count: string }>(),
      this.attachEngagementStats(posts, currentUserId),
    ]);

    const {
      repostsCountMap,
      userRepostedSet,
      commentsCountMap,
      viewsCountMap,
      userViewedSet,
    } = engagementStats;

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
      repostsCount: repostsCountMap.get(post.id) ?? 0,
      isReposted: userRepostedSet.has(post.id),
      commentsCount: commentsCountMap.get(post.id) ?? 0,
      viewsCount: viewsCountMap.get(post.id) ?? 0,
      hasViewed: userViewedSet.has(post.id),
      repostedBy: repostedByMap?.get(post.id) ?? null,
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
    const followerIds = new Set(followers.map((f) => f.followerId));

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
        message: `${formatted.author.displayName} (@${formatted.author.username}) published a new entry`,
        link: "/",
      });
    }

    const mentionedUsernames = Array.from(
      new Set(
        (dto.content.match(/(?:^|\s)@([a-zA-Z0-9_]+)/g) || []).map((match) =>
          match.trim().slice(1),
        ),
      ),
    );

    if (mentionedUsernames.length > 0) {
      const mentionedUsers = await this.userRepo.find({
        where: { username: In(mentionedUsernames) },
      });

      for (const mentionedUser of mentionedUsers) {
        if (mentionedUser.id === authorId) continue;
        if (followerIds.has(mentionedUser.id)) continue;

        await this.notificationsService.createAndEmit({
          recipientId: mentionedUser.id,
          actorId: authorId,
          type: "NEW_POST",
          message: `${formatted.author.displayName} (@${formatted.author.username}) mentioned you in a post`,
          link: "/",
        });
      }
    }

    return formatted;
  }

  async getTrendingHashtags(limit = 10) {
    const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 30);

    const posts = await this.postRepo.find({
      select: {
        id: true,
        content: true,
      },
      order: { createdAt: "DESC" },
      take: 300,
    });

    const counts = new Map<string, number>();

    for (const post of posts) {
      const tags = this.extractHashtags(post.content);
      for (const tag of tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, safeLimit)
      .map(([tag, count]) => ({ tag, count }));
  }

 async getPostsByHashtag(
  rawTag: string,
  currentUserId: string,
  page = 1,
  limit = 10,
) {
  const normalizedTag = rawTag.replace(/^#/, '').trim().toLowerCase();
  if (!normalizedTag) {
    return {
      tag: '',
      items: [],
      meta: { page, limit, total: 0, totalPages: 0 },
    };
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(Math.max(1, Number(limit) || 10), 50);

  const escapedTag = normalizedTag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regexPattern = `#${escapedTag}(?![a-zA-Z0-9_а-яА-ЯёЁіІїЇєЄґҐ])`

  const [posts, total] = await this.postRepo
    .createQueryBuilder('post')
    .leftJoinAndSelect('post.author', 'author')
    .leftJoinAndSelect('post.group', 'group')
    .where('post.content ~* :pattern', { pattern: regexPattern })
    .orderBy('post.createdAt', 'DESC')
    .skip((safePage - 1) * safeLimit)
    .take(safeLimit)
    .getManyAndCount();

  const items = await this.formatPosts(posts, currentUserId);

  return {
    tag: normalizedTag,
    items,
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}


 async getFeed(userId: string, page: number, limit: number) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(Math.max(1, Number(limit) || 10), 50);
  const offset = (safePage - 1) * safeLimit;

  const follows = await this.followRepo.find({
    where: { followerId: userId },
    select: { followingId: true },
  });
  const actorIds = Array.from(
    new Set([userId, ...follows.map((f) => f.followingId)]),
  );

  const countRows: Array<{ total: string }> = await AppDataSource.query(
    `
    SELECT COUNT(*)::int AS total
    FROM (
      SELECT p.id AS "postId"
      FROM "posts" p
      WHERE p."authorId" = ANY($1::uuid[])
      UNION
      SELECT r."postId" AS "postId"
      FROM "reposts" r
      WHERE r."userId" = ANY($1::uuid[])
    ) feed_items
    `,
    [actorIds],
  );
  const total = Number(countRows[0]?.total ?? 0);

  if (total === 0) {
    return {
      items: [],
      meta: { page: safePage, limit: safeLimit, total: 0, totalPages: 0 },
    };
  }

  const pageRows: Array<{
    postId: string;
    sortDate: Date;
    reposterId: string | null;
  }> = await AppDataSource.query(
    `
    WITH combined AS (
      SELECT
        p.id AS "postId",
        p."createdAt" AS "sortDate",
        NULL::uuid AS "reposterId"
      FROM "posts" p
      WHERE p."authorId" = ANY($1::uuid[])
      UNION ALL
      SELECT
        r."postId" AS "postId",
        r."createdAt" AS "sortDate",
        r."userId" AS "reposterId"
      FROM "reposts" r
      WHERE r."userId" = ANY($1::uuid[])
    ),
    deduped AS (
      SELECT DISTINCT ON ("postId")
        "postId",
        "sortDate",
        "reposterId"
      FROM combined
      ORDER BY "postId", "sortDate" DESC
    )
    SELECT "postId", "sortDate", "reposterId"
    FROM deduped
    ORDER BY "sortDate" DESC
    LIMIT $2 OFFSET $3
    `,
    [actorIds, safeLimit, offset],
  );

  const postIds = pageRows.map((r) => r.postId);
  if (postIds.length === 0) {
    return {
      items: [],
      meta: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  const posts = await this.postRepo.find({
    where: { id: In(postIds) },
    relations: { author: true, group: true } as any,
  });
  const postsById = new Map(posts.map((p) => [p.id, p]));

  const reposterIds = Array.from(
    new Set(pageRows.map((r) => r.reposterId).filter(Boolean) as string[]),
  );
  const reposters = reposterIds.length
    ? await this.userRepo.find({
        where: { id: In(reposterIds) },
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
        },
      })
    : [];
  const repostersById = new Map(reposters.map((u) => [u.id, u]));

  const repostedByMap = new Map<
    string,
    {
      id: string;
      username: string;
      displayName: string;
      avatarUrl: string | null;
    }
  >();

  const orderedPosts: Post[] = [];
  for (const row of pageRows) {
    const post = postsById.get(row.postId);
    if (!post) continue;
    orderedPosts.push(post);
    if (row.reposterId) {
      const reposter = repostersById.get(row.reposterId);
      if (reposter) {
        repostedByMap.set(post.id, {
          id: reposter.id,
          username: reposter.username,
          displayName: reposter.displayName,
          avatarUrl: reposter.avatarUrl ?? null,
        });
      }
    }
  }

  const items = await this.formatPosts(orderedPosts, userId, repostedByMap);

  return {
    items,
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}

  async searchPosts(
    currentUserId: string,
    page: number,
    limit: number,
    search?: string,
  ) {
    const trimmed = search?.trim();

    if (trimmed?.startsWith("#") && trimmed.length > 1) {
      return this.getPostsByHashtag(
        trimmed.slice(1),
        currentUserId,
        page,
        limit,
      );
    }

    const qb = this.postRepo
      .createQueryBuilder("post")
      .leftJoinAndSelect("post.author", "author")
      .leftJoinAndSelect("post.group", "group")
      .orderBy("post.createdAt", "DESC")
      .skip((page - 1) * limit)
      .take(limit);

    if (trimmed) {
      qb.where("post.content ILIKE :search", { search: `%${trimmed}%` });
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

  async repostPost(postId: string, userId: string) {
    const post = await this.postRepo.findOneBy({ id: postId });
    if (!post) throw ApiError.notFound("Post not found");

    const existing = await this.repostRepo.findOneBy({ postId, userId });
    if (!existing) {
      await this.repostRepo.save(this.repostRepo.create({ postId, userId }));
    }

    const repostsCount = await this.repostRepo.countBy({ postId });
    return { reposted: true, repostsCount };
  }

  async unrepostPost(postId: string, userId: string) {
    await this.repostRepo.delete({ postId, userId });
    const repostsCount = await this.repostRepo.countBy({ postId });
    return { reposted: false, repostsCount };
  }

  async recordView(postId: string, userId: string) {
    const post = await this.postRepo.findOneBy({ id: postId });
    if (!post) throw ApiError.notFound("Post not found");

    const existing = await this.viewRepo.findOneBy({ postId, userId });
    if (!existing) {
      await this.viewRepo.save(this.viewRepo.create({ postId, userId }));
    }

    const viewsCount = await this.viewRepo.countBy({ postId });
    return { viewsCount, hasViewed: true };
  }
}