import { AppDataSource } from '../../config/data-source.js';
import { User } from '../../entities/User.js';
import { Follow } from '../../entities/Follow.js';
import { Post } from '../../entities/Post.js';
import { Like } from '../../entities/Like.js';
import { ApiError } from '../../common/ApiError.js';
import type { UpdateProfileDto } from './users.schema.js';
import { In } from 'typeorm';

export class UsersService {
  private userRepo = AppDataSource.getRepository(User);
  private followRepo = AppDataSource.getRepository(Follow);
  private postRepo = AppDataSource.getRepository(Post);
  private likeRepo = AppDataSource.getRepository(Like);

  async searchUsers(query?: string) {
    const qb = this.userRepo.createQueryBuilder('user').take(20);

    if (query && query.trim()) {
      qb.where('user.username ILIKE :q OR user.displayName ILIKE :q', {
        q: `%${query.trim()}%`,
      });
    }

    const users = await qb.getMany();
    return users.map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      bio: u.bio ?? null,
      avatarUrl: u.avatarUrl ?? null,
    }));
  }

  async getProfileByUsername(username: string, currentUserId: string) {
    const user = await this.userRepo.findOneBy({ username: username.toLowerCase() });
    if (!user) {
      throw ApiError.notFound("User not found");
    }

    const [followersCount, followingCount, isFollowingRecord, posts] = await Promise.all([
      this.followRepo.countBy({ followingId: user.id }),
      this.followRepo.countBy({ followerId: user.id }),
      this.followRepo.findOneBy({ followerId: currentUserId, followingId: user.id }),
      this.postRepo
        .createQueryBuilder('post')
        .leftJoinAndSelect('post.author', 'author')
        .where('post.authorId = :authorId', { authorId: user.id })
        .andWhere('(post.groupId IS NULL AND COALESCE(post.postedAsGroup, false) = false)')
        .orderBy('post.createdAt', 'DESC')
        .getMany(),
    ]);

    const postIds = posts.map((p) => p.id);
    const countsMap = new Map<string, number>();
    const likedPostIds = new Set<string>();

    if (postIds.length > 0) {
      const rawCounts = await this.likeRepo
        .createQueryBuilder('like')
        .select('like.postId', 'postId')
        .addSelect('COUNT(*)', 'count')
        .where('like.postId IN (:...postIds)', { postIds })
        .groupBy('like.postId')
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
      posts: posts.map((post) => ({
        id: post.id,
        content: post.content,
        imageUrl: post.imageUrl ?? null,
        createdAt: post.createdAt,
        author: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl ?? null,
        },
        likesCount: countsMap.get(post.id) ?? 0,
        isLiked: likedPostIds.has(post.id),
      })),
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.userRepo.findOneBy({ id: userId });
    if (!user) {
      throw ApiError.notFound("User not found");
    }

    if (dto.username && dto.username.toLowerCase() !== user.username) {
      const taken = await this.userRepo.findOneBy({ username: dto.username.toLowerCase() });
      if (taken) {
        throw ApiError.badRequest("This username is already taken");
      }
      user.username = dto.username.toLowerCase();
    }

    if (dto.displayName !== undefined) user.displayName = dto.displayName;
    if (dto.bio !== undefined) user.bio = dto.bio;
    if (dto.avatarUrl !== undefined) user.avatarUrl = dto.avatarUrl ?? undefined;
    if (dto.bannerUrl !== undefined) user.bannerUrl = dto.bannerUrl ?? undefined;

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

    const existing = await this.followRepo.findOneBy({ followerId, followingId });
    if (!existing) {
      await this.followRepo.save(this.followRepo.create({ followerId, followingId }));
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
      order: { createdAt: 'DESC' },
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