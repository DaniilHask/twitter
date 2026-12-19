import { AppDataSource } from "../../config/data-source.js";
import { User } from "../../entities/User.js";
import { Follow } from "../../entities/Follow.js";
import { Post } from "../../entities/Post.js";
import { Like } from "../../entities/Like.js";
import { ApiError } from "../../utils/ApiError.js";
import type { UpdateProfileDto } from "./users.schema.js";
import { Repost } from "../../entities/Repost.js";
import { Comment } from "../../entities/Comment.js";
import { PostView } from "../../entities/PostView.js";
import { PostsService } from "../posts/posts.service.js";
import { In } from "typeorm";

export class UsersService {
  private userRepo = AppDataSource.getRepository(User);
  private followRepo = AppDataSource.getRepository(Follow);
  private postRepo = AppDataSource.getRepository(Post);
  private likeRepo = AppDataSource.getRepository(Like);
  private repostRepo = AppDataSource.getRepository(Repost);
  private commentRepo = AppDataSource.getRepository(Comment);
  private viewRepo = AppDataSource.getRepository(PostView);
  private postsService = new PostsService();

  async searchUsers(query?: string, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const qb = this.userRepo
      .createQueryBuilder("user")
      .orderBy("user.createdAt", "DESC")
      .addOrderBy("user.id", "ASC")
      .skip(skip)
      .take(limit);

    if (query && query.trim()) {
      qb.where("user.username ILIKE :q OR user.displayName ILIKE :q", {
        q: `%${query.trim()}%`,
      });
    }

    const [users, total] = await qb.getManyAndCount();
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      items: users.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        bio: u.bio ?? null,
        avatarUrl: u.avatarUrl ?? null,
      })),
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page < totalPages,
      },
    };
  }

  async getProfileByUsername(username: string, currentUserId: string) {
    const user = await this.userRepo.findOneBy({
      username: username.toLowerCase(),
    });
    if (!user) {
      throw ApiError.notFound("User not found");
    }

    const [
      followersCount,
      followingCount,
      isFollowingRecord,
      ownPosts,
      userReposts,
    ] = await Promise.all([
      this.followRepo.countBy({ followingId: user.id }),
      this.followRepo.countBy({ followerId: user.id }),
      this.followRepo.findOneBy({
        followerId: currentUserId,
        followingId: user.id,
      }),
      this.postRepo
        .createQueryBuilder("post")
        .leftJoinAndSelect("post.author", "author")
        .where("post.authorId = :authorId", { authorId: user.id })
        .andWhere(
          "(post.groupId IS NULL AND COALESCE(post.postedAsGroup, false) = false)",
        )
        .orderBy("post.createdAt", "DESC")
        .getMany(),
      this.repostRepo.find({
        where: { userId: user.id },
        relations: {
          user: true,
          post: {
            author: true,
            group: true,
          },
        } as any,
        order: { createdAt: "DESC" },
      }),
    ]);

    const repostedPostsMap = new Map<
      string,
      {
        post: Post;
        repostedAt: Date;
        repostedBy: {
          id: string;
          username: string;
          displayName: string;
          avatarUrl: string | null;
        };
      }
    >();

    for (const r of userReposts) {
      if (!r.post) continue;
      const reposter = r.user ?? user;
      if (!repostedPostsMap.has(r.post.id)) {
        repostedPostsMap.set(r.post.id, {
          post: r.post,
          repostedAt: r.createdAt,
          repostedBy: {
            id: reposter.id,
            username: reposter.username,
            displayName: reposter.displayName,
            avatarUrl: reposter.avatarUrl ?? null,
          },
        });
      }
    }

    const ownPostIds = new Set(ownPosts.map((p) => p.id));

    const combinedEntries: Array<{
      post: Post;
      sortDate: Date;
      repostedBy: {
        id: string;
        username: string;
        displayName: string;
        avatarUrl: string | null;
      } | null;
    }> = [];

    for (const post of ownPosts) {
      const repostMeta = repostedPostsMap.get(post.id);
      combinedEntries.push({
        post,
        sortDate: repostMeta
          ? new Date(repostMeta.repostedAt)
          : new Date(post.createdAt),
        repostedBy: repostMeta ? repostMeta.repostedBy : null,
      });
    }

    for (const [postId, entry] of repostedPostsMap.entries()) {
      if (ownPostIds.has(postId)) continue;
      combinedEntries.push({
        post: entry.post,
        sortDate: new Date(entry.repostedAt),
        repostedBy: entry.repostedBy,
      });
    }

    combinedEntries.sort((a, b) => b.sortDate.getTime() - a.sortDate.getTime());

    const allPostsToFormat = combinedEntries.map((e) => e.post);
    const postIds = allPostsToFormat.map((p) => p.id);

    const countsMap = new Map<string, number>();
    const likedPostIds = new Set<string>();

    const engagementStats = await this.postsService.attachEngagementStats(
      allPostsToFormat,
      currentUserId,
    );

    if (postIds.length > 0) {
      const rawCounts = await this.likeRepo
        .createQueryBuilder("like")
        .select("like.postId", "postId")
        .addSelect("COUNT(*)", "count")
        .where("like.postId IN (:...postIds)", { postIds })
        .groupBy("like.postId")
        .getRawMany<{ postId: string; count: string }>();

      for (const row of rawCounts) {
        countsMap.set(row.postId, Number(row.count));
      }

      const userLikes = await this.likeRepo.find({
        where: { userId: currentUserId, postId: In(postIds) },
      });
      for (const l of userLikes) {
        likedPostIds.add(l.postId);
      }
    }

    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      bio: user.bio ?? null,
      avatarUrl: user.avatarUrl ?? null,
      bannerUrl: user.bannerUrl ?? null,
      createdAt: user.createdAt,
      followersCount,
      followingCount,
      isFollowing: Boolean(isFollowingRecord),
      isOwnProfile: user.id === currentUserId,
      posts: combinedEntries.map(({ post, repostedBy }) => {
        const realAuthor = post.author ?? user;
        const groupObj = (post as any).group;
        const isGroup = Boolean(groupObj || (post as any).groupId);

        return {
          id: post.id,
          content: post.content,
          imageUrl: post.imageUrl ?? null,
          createdAt: post.createdAt,
          postedAsGroup: isGroup,
          groupId: (post as any).groupId ?? groupObj?.id ?? null,
          group: groupObj
            ? {
                id: groupObj.id,
                name: groupObj.name,
                slug: groupObj.slug,
                avatarUrl: groupObj.avatarUrl ?? null,
                ownerId: groupObj.ownerId,
              }
            : null,
          repostedBy,
          author: {
            id: realAuthor.id,
            username: realAuthor.username,
            displayName: realAuthor.displayName,
            avatarUrl: realAuthor.avatarUrl ?? null,
          },
          likesCount: countsMap.get(post.id) ?? 0,
          isLiked: likedPostIds.has(post.id),
          repostsCount: engagementStats.repostsCountMap.get(post.id) ?? 0,
          isReposted: engagementStats.userRepostedSet.has(post.id),
          commentsCount: engagementStats.commentsCountMap.get(post.id) ?? 0,
          viewsCount: engagementStats.viewsCountMap.get(post.id) ?? 0,
          hasViewed: engagementStats.userViewedSet.has(post.id),
        };
      }),
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.userRepo.findOneBy({ id: userId });
    if (!user) {
      throw ApiError.notFound("User not found");
    }

    if (dto.username && dto.username.toLowerCase() !== user.username) {
      const taken = await this.userRepo.findOneBy({
        username: dto.username.toLowerCase(),
      });
      if (taken) {
        throw ApiError.badRequest("This username is already taken");
      }
      user.username = dto.username.toLowerCase();
    }

    if (dto.displayName !== undefined) user.displayName = dto.displayName;
    if (dto.bio !== undefined) user.bio = dto.bio;
    if (dto.avatarUrl !== undefined)
      user.avatarUrl = dto.avatarUrl ?? undefined;
    if (dto.bannerUrl !== undefined)
      user.bannerUrl = dto.bannerUrl ?? undefined;

    await this.userRepo.save(user);
    return user;
  }

  async follow(followerId: string, followingId: string) {
    if (followerId === followingId) {
      throw ApiError.badRequest("You cannot follow yourself");
    }

    const targetUser = await this.userRepo.findOneBy({ id: followingId });
    if (!targetUser) {
      throw ApiError.notFound("User not found");
    }

    const existing = await this.followRepo.findOneBy({
      followerId,
      followingId,
    });
    if (!existing) {
      await this.followRepo.save(
        this.followRepo.create({ followerId, followingId }),
      );
    }

    return { following: true };
  }

  async unfollow(followerId: string, followingId: string) {
    await this.followRepo.delete({ followerId, followingId });
    return { following: false };
  }

  async getFollowingList(userId: string) {
    const follows = await this.followRepo.find({
      where: { followerId: userId },
      relations: { following: true },
      order: { createdAt: "DESC" },
    });

    return follows.map((f) => ({
      id: f.following.id,
      username: f.following.username,
      displayName: f.following.displayName,
      bio: f.following.bio ?? null,
      avatarUrl: f.following.avatarUrl ?? null,
    }));
  }
}
