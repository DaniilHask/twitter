import { In } from "typeorm";
import { AppDataSource } from "../../config/data-source.js";
import { ApiError } from "../../utils/ApiError.js";
import { Group } from "../../entities/Group.js";
import { GroupMember } from "../../entities/GroupMember.js";
import { Post } from "../../entities/Post.js";
import { Like } from "../../entities/Like.js";
import { getIO } from "../../socket.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { PostsService } from "../posts/posts.service.js";
import type {
  CreateGroupDto,
  UpdateGroupDto,
  CreateGroupPostDto,
} from "./groups.schema.js";

interface EngagementMaps {
  repostsCountMap?: Map<string, number>;
  userRepostedSet?: Set<string>;
  commentsCountMap?: Map<string, number>;
  viewsCountMap?: Map<string, number>;
  userViewedSet?: Set<string>;
}

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9а-яё]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "group"}-${Math.random().toString(36).slice(2, 6)}`;
}

export class GroupsService {
  private groupRepo = AppDataSource.getRepository(Group);
  private memberRepo = AppDataSource.getRepository(GroupMember);
  private postRepo = AppDataSource.getRepository(Post);
  private likeRepo = AppDataSource.getRepository(Like);
  private notificationsService = new NotificationsService();
  private postsService = new PostsService();

  private formatGroupPost(
    post: Post,
    groupFallback: Group,
    likesCount = 0,
    isLiked = false,
    stats?: EngagementMaps,
  ) {
    const g = (post as any).group ?? groupFallback;
    return {
      id: post.id,
      content: post.content,
      imageUrl: post.imageUrl ?? null,
      createdAt: post.createdAt,
      postedAsGroup: true,
      groupId: g.id,
      group: {
        id: g.id,
        name: g.name,
        slug: g.slug,
        avatarUrl: g.avatarUrl ?? null,
        ownerId: g.ownerId,
      },
      author: post.author
        ? {
            id: post.author.id,
            username: post.author.username,
            displayName: post.author.displayName,
            avatarUrl: post.author.avatarUrl ?? null,
          }
        : undefined,
      likesCount,
      isLiked,
      repostsCount: stats?.repostsCountMap?.get(post.id) ?? 0,
      isReposted: stats?.userRepostedSet?.has(post.id) ?? false,
      commentsCount: stats?.commentsCountMap?.get(post.id) ?? 0,
      viewsCount: stats?.viewsCountMap?.get(post.id) ?? 0,
      hasViewed: stats?.userViewedSet?.has(post.id) ?? false,
    };
  }

 async listGroups(userId?: string, page = 1, limit = 10, search?: string) {
    const skip = (page - 1) * limit;
    const normalizedSearch = search?.trim().toLowerCase() ?? "";

    const qb = this.groupRepo
      .createQueryBuilder("group")
      .leftJoinAndSelect("group.owner", "owner")
      .orderBy("group.createdAt", "DESC")
      .addOrderBy("group.id", "DESC");

    if (normalizedSearch) {
      const pattern = `%${normalizedSearch}%`;
      qb.andWhere(
        `(
          LOWER(group.name) LIKE :pattern
          OR LOWER(group.slug) LIKE :pattern
          OR LOWER(COALESCE(group.description, '')) LIKE :pattern
          OR LOWER(COALESCE(owner.username, '')) LIKE :pattern
          OR LOWER(COALESCE(owner.displayName, '')) LIKE :pattern
        )`,
        { pattern },
      );
    }

    const total = await qb.getCount();
    const groups = await qb.skip(skip).take(limit).getMany();

    const groupIds = groups.map((g) => g.id);
    const membersCountMap = new Map<string, number>();
    const userMemberSet = new Set<string>();

    if (groupIds.length > 0) {
      const rawCounts = await this.memberRepo
        .createQueryBuilder("member")
        .select("member.groupId", "groupId")
        .addSelect("COUNT(*)", "count")
        .where("member.groupId IN (:...groupIds)", { groupIds })
        .groupBy("member.groupId")
        .getRawMany<{ groupId: string; count: string }>();

      for (const row of rawCounts) {
        membersCountMap.set(row.groupId, Number(row.count) || 0);
      }

      if (userId) {
        const userMemberships = await this.memberRepo.find({
          where: { userId, groupId: In(groupIds) },
        });
        for (const m of userMemberships) {
          userMemberSet.add(m.groupId);
        }
      }
    }

    const items = groups.map((g) => ({
      id: g.id,
      name: g.name,
      slug: g.slug,
      description: g.description,
      avatarUrl: g.avatarUrl,
      bannerUrl: g.bannerUrl,
      ownerId: g.ownerId,
      owner: g.owner
        ? {
            id: g.owner.id,
            username: g.owner.username,
            displayName: g.owner.displayName,
            avatarUrl: g.owner.avatarUrl,
          }
        : null,
      membersCount: membersCountMap.get(g.id) ?? 0,
      isMember: userMemberSet.has(g.id),
      isOwner: Boolean(userId && g.ownerId === userId),
      createdAt: g.createdAt,
    }));

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page < totalPages,
      },
    };
  }

  async createGroup(userId: string, dto: CreateGroupDto) {
    const group = this.groupRepo.create({
      name: dto.name,
      slug: slugify(dto.name),
      description: dto.description ? dto.description : null,
      avatarUrl: dto.avatarUrl || null,
      bannerUrl: dto.bannerUrl || null,
      ownerId: userId,
    });

    await this.groupRepo.save(group);

    const ownerMember = this.memberRepo.create({
      groupId: group.id,
      userId,
      role: "owner",
    });
    await this.memberRepo.save(ownerMember);

    return {
      ...group,
      membersCount: 1,
      isMember: true,
      isOwner: true,
    };
  }

  async updateGroup(groupId: string, userId: string, dto: UpdateGroupDto) {
    const group = await this.groupRepo.findOne({
      where: { id: groupId },
      relations: {
        owner: true,
        members: true,
      },
    });

    if (!group) {
      throw ApiError.notFound("Group not found");
    }

    if (group.ownerId !== userId) {
      throw ApiError.forbidden(
        "Only the group creator can edit group settings",
      );
    }

    if (dto.name !== undefined) {
      group.name = dto.name;
    }

    if (dto.description !== undefined) {
      group.description = dto.description ? dto.description : null;
    }

    if (dto.avatarUrl !== undefined) {
      group.avatarUrl = dto.avatarUrl || null;
    }

    if (dto.bannerUrl !== undefined) {
      group.bannerUrl = dto.bannerUrl || null;
    }

    await this.groupRepo.save(group);

    return {
      id: group.id,
      name: group.name,
      slug: group.slug,
      description: group.description,
      avatarUrl: group.avatarUrl,
      bannerUrl: group.bannerUrl,
      ownerId: group.ownerId,
      owner: group.owner
        ? {
            id: group.owner.id,
            username: group.owner.username,
            displayName: group.owner.displayName,
            avatarUrl: group.owner.avatarUrl,
          }
        : null,
      membersCount: group.members?.length ?? 0,
      isMember: true,
      isOwner: true,
    };
  }

  async getGroupById(groupId: string, userId?: string) {
    const group = await this.groupRepo.findOne({
      where: { id: groupId },
      relations: {
        owner: true,
        members: {
          user: true,
        },
      },
    });

    if (!group) {
      throw ApiError.notFound("Group not found");
    }

    const posts = await this.postRepo.find({
      where: { groupId: group.id },
      relations: {
        author: true,
        group: true,
      } as any,
      order: { createdAt: "DESC" },
    });

    const postIds = posts.map((p) => p.id);
    const countsMap = new Map<string, number>();
    const likedPostIds = new Set<string>();

    const stats = await this.postsService.attachEngagementStats(posts, userId);

    if (postIds.length > 0) {
      const rawCounts = await this.likeRepo
        .createQueryBuilder("like")
        .select("like.postId", "postId")
        .addSelect("COUNT(*)", "count")
        .where("like.postId IN (:...postIds)", { postIds })
        .groupBy("like.postId")
        .getRawMany<{ postId: string; count: string }>();

      for (const row of rawCounts) {
        countsMap.set(row.postId, Number(row.count) || 0);
      }

      if (userId) {
        const userLikes = await this.likeRepo.find({
          where: { userId, postId: In(postIds) },
        });
        for (const l of userLikes) {
          likedPostIds.add(l.postId);
        }
      }
    }

    const formattedPosts = posts.map((p) =>
      this.formatGroupPost(
        p,
        group,
        countsMap.get(p.id) ?? 0,
        likedPostIds.has(p.id),
        stats,
      ),
    );

    return {
      id: group.id,
      name: group.name,
      slug: group.slug,
      description: group.description,
      avatarUrl: group.avatarUrl,
      bannerUrl: group.bannerUrl,
      ownerId: group.ownerId,
      owner: group.owner
        ? {
            id: group.owner.id,
            username: group.owner.username,
            displayName: group.owner.displayName,
            avatarUrl: group.owner.avatarUrl,
          }
        : null,
      membersCount: group.members.length,
      members: group.members.map((m) => ({
        id: m.user.id,
        username: m.user.username,
        displayName: m.user.displayName,
        avatarUrl: m.user.avatarUrl,
        role: m.role,
      })),
      isMember: Boolean(
        userId && group.members.some((m) => m.userId === userId),
      ),
      isOwner: Boolean(userId && group.ownerId === userId),
      posts: formattedPosts,
    };
  }

  async joinGroup(groupId: string, userId: string) {
    const group = await this.groupRepo.findOne({ where: { id: groupId } });
    if (!group) {
      throw ApiError.notFound("Group not found");
    }

    const existing = await this.memberRepo.findOne({
      where: { groupId, userId },
    });

    if (existing) {
      return {
        alreadyMember: true,
        message: "Already a member",
        isMember: true,
      };
    }

    const member = this.memberRepo.create({
      groupId,
      userId,
      role: group.ownerId === userId ? "owner" : "member",
    });
    await this.memberRepo.save(member);

    return { alreadyMember: false, message: "Joined group", isMember: true };
  }

  async leaveGroup(groupId: string, userId: string) {
    const group = await this.groupRepo.findOne({ where: { id: groupId } });
    if (!group) {
      throw ApiError.notFound("Group not found");
    }

    if (group.ownerId === userId) {
      throw ApiError.badRequest("Group owner cannot leave their own group");
    }

    await this.memberRepo.delete({ groupId, userId });
    return { message: "Left group", isMember: false };
  }

  async createGroupPost(
    groupId: string,
    userId: string,
    dto: CreateGroupPostDto,
  ) {
    const group = await this.groupRepo.findOne({ where: { id: groupId } });
    if (!group) {
      throw ApiError.notFound("Group not found");
    }

    if (group.ownerId !== userId) {
      throw ApiError.forbidden(
        "Only the group creator can publish posts in this group",
      );
    }

    const post = this.postRepo.create({
      content: dto.content,
      imageUrl: dto.imageUrl || null,
      authorId: userId,
      groupId: group.id,
      postedAsGroup: true,
    } as Partial<Post>);

    const saved = await this.postRepo.save(post);
    const fullPost = await this.postRepo.findOne({
      where: { id: saved.id },
      relations: {
        author: true,
        group: true,
      } as any,
    });

    const formatted = this.formatGroupPost(fullPost ?? saved, group, 0, false);

    const members = await this.memberRepo.find({
      where: { groupId: group.id },
    });

    const subscriberIds = Array.from(
      new Set(
        members
          .map((m) => m.userId)
          .filter((memberUserId) => memberUserId && memberUserId !== userId),
      ),
    );

    try {
      const io = getIO();
      for (const recipientId of subscriberIds) {
        io.to(`user:${recipientId}`).emit("group:post:new", {
          groupId: group.id,
          post: formatted,
        });

        await this.notificationsService.createAndEmit({
          recipientId,
          actorId: userId,
          type: "NEW_GROUP_POST" as any,
          message: `New post from the group «${group.name}»`,
          link: `/groups/${group.id}`,
        });
      }
    } catch (notifyErr) {
      console.error("Failed to emit group post notification:", notifyErr);
    }

    return formatted;
  }
}
