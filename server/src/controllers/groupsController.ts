import type { Request, Response } from "express";
import { In } from "typeorm";
import { getIO } from "../socket.js";
import { Like } from "../entities/Like.js";
import { AppDataSource } from "../config/data-source.js";
import { Group } from "../entities/Group.js";
import { GroupMember } from "../entities/GroupMember.js";
import { Post } from "../entities/Post.js";
import { NotificationsService } from "../modules/notifications/notifications.service.js";
import { PostsService } from "../modules/posts/posts.service.js";

const groupRepo = () => AppDataSource.getRepository(Group);
const memberRepo = () => AppDataSource.getRepository(GroupMember);
const postRepo = () => AppDataSource.getRepository(Post);
const likeRepo = () => AppDataSource.getRepository(Like);
const notificationsService = new NotificationsService();
const postsService = new PostsService();

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9а-яё]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "group"}-${Math.random().toString(36).slice(2, 6)}`;
}

interface EngagementMaps {
  repostsCountMap?: Map<string, number>;
  userRepostedSet?: Set<string>;
  commentsCountMap?: Map<string, number>;
  viewsCountMap?: Map<string, number>;
  userViewedSet?: Set<string>;
}

function formatGroupPost(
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

export async function listGroups(req: Request, res: Response) {
  const userId = (req as any).userId ?? (req as any).user?.id;
  const groups = await groupRepo().find({
    relations: {
      owner: true,
      members: true,
    },
    order: { createdAt: "DESC" },
  });

  const result = groups.map((g) => ({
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
    membersCount: g.members?.length ?? 0,
    isMember: Boolean(userId && g.members?.some((m) => m.userId === userId)),
    isOwner: Boolean(userId && g.ownerId === userId),
    createdAt: g.createdAt,
  }));

  res.json(result);
}

export async function createGroup(req: Request, res: Response) {
  const userId = (req as any).userId ?? (req as any).user?.id;
  const { name, description, avatarUrl, bannerUrl } = req.body;

  if (!name || !String(name).trim()) {
    return res.status(400).json({ message: "Group name is required" });
  }

  const group = groupRepo().create({
    name: String(name).trim(),
    slug: slugify(name),
    description: description ? String(description).trim() : null,
    avatarUrl: avatarUrl || null,
    bannerUrl: bannerUrl || null,
    ownerId: userId,
  });

  await groupRepo().save(group);

  const ownerMember = memberRepo().create({
    groupId: group.id,
    userId,
    role: "owner",
  });
  await memberRepo().save(ownerMember);

  res.status(201).json({
    ...group,
    membersCount: 1,
    isMember: true,
    isOwner: true,
  });
}

export async function updateGroup(req: Request, res: Response) {
  const userId = (req as any).userId ?? (req as any).user?.id;
  const id = String(req.params.id);
  const { name, description, avatarUrl, bannerUrl } = req.body;

  const group = await groupRepo().findOne({
    where: { id },
    relations: {
      owner: true,
      members: true,
    },
  });

  if (!group) {
    return res.status(404).json({ message: "Group not found" });
  }

  if (group.ownerId !== userId) {
    return res
      .status(403)
      .json({ message: "Only the group creator can edit group settings" });
  }

  if (typeof name === "string") {
    const trimmedName = name.trim();
    if (!trimmedName) {
      return res.status(400).json({ message: "Group name cannot be empty" });
    }
    group.name = trimmedName;
  }

  if (description !== undefined) {
    group.description = description ? String(description).trim() : null;
  }

  if (avatarUrl !== undefined) {
    group.avatarUrl = avatarUrl || null;
  }

  if (bannerUrl !== undefined) {
    group.bannerUrl = bannerUrl || null;
  }

  await groupRepo().save(group);

  return res.json({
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
  });
}

export async function getGroupById(req: Request, res: Response) {
  const userId = (req as any).userId ?? (req as any).user?.id;
  const id = String(req.params.id);

  const group = await groupRepo().findOne({
    where: { id },
    relations: {
      owner: true,
      members: {
        user: true,
      },
    },
  });

  if (!group) {
    return res.status(404).json({ message: "Group not found" });
  }

  const posts = await postRepo().find({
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

  const stats = await postsService.attachEngagementStats(posts, userId);

  if (postIds.length > 0) {
    const rawCounts = await likeRepo()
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
      const userLikes = await likeRepo().find({
        where: { userId, postId: In(postIds) },
      });
      for (const l of userLikes) {
        likedPostIds.add(l.postId);
      }
    }
  }

  const formattedPosts = posts.map((p) =>
    formatGroupPost(
      p,
      group,
      countsMap.get(p.id) ?? 0,
      likedPostIds.has(p.id),
      stats,
    ),
  );

  res.json({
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
    isMember: Boolean(userId && group.members.some((m) => m.userId === userId)),
    isOwner: Boolean(userId && group.ownerId === userId),
    posts: formattedPosts,
  });
}

export async function joinGroup(req: Request, res: Response) {
  const userId = (req as any).userId ?? (req as any).user?.id;
  const id = String(req.params.id);

  const group = await groupRepo().findOne({ where: { id } });
  if (!group) {
    return res.status(404).json({ message: "Group not found" });
  }

  const existing = await memberRepo().findOne({
    where: { groupId: id, userId },
  });

  if (existing) {
    return res
      .status(200)
      .json({ message: "Already a member", isMember: true });
  }

  const member = memberRepo().create({
    groupId: id,
    userId,
    role: group.ownerId === userId ? "owner" : "member",
  });
  await memberRepo().save(member);

  res.status(201).json({ message: "Joined group", isMember: true });
}

export async function leaveGroup(req: Request, res: Response) {
  const userId = (req as any).userId ?? (req as any).user?.id;
  const id = String(req.params.id);

  const group = await groupRepo().findOne({ where: { id } });
  if (!group) {
    return res.status(404).json({ message: "Group not found" });
  }

  if (group.ownerId === userId) {
    return res
      .status(400)
      .json({ message: "Group owner cannot leave their own group" });
  }

  await memberRepo().delete({ groupId: id, userId });
  res.json({ message: "Left group", isMember: false });
}

export async function createGroupPost(req: Request, res: Response) {
  try {
    const userId = (req as any).userId ?? (req as any).user?.id;
    const id = String(req.params.id);
    const { content, imageUrl } = req.body;

    const group = await groupRepo().findOne({ where: { id } });
    if (!group) {
      return res.status(404).json({ message: "Group not found" });
    }

    if (group.ownerId !== userId) {
      return res.status(403).json({
        message: "Only the group creator can publish posts in this group",
      });
    }

    if (!content || !String(content).trim()) {
      return res.status(400).json({ message: "Post content is required" });
    }

    const post: Post = postRepo().create({
      content: String(content).trim(),
      imageUrl: imageUrl || null,
      authorId: userId,
      groupId: group.id,
      postedAsGroup: true,
    } as Partial<Post>);

    const saved = await postRepo().save(post);
    const fullPost = await postRepo().findOne({
      where: { id: saved.id },
      relations: {
        author: true,
        group: true,
      } as any,
    });

    const formatted = formatGroupPost(fullPost ?? saved, group, 0, false);

    const members = await memberRepo().find({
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

        await notificationsService.createAndEmit({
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

    return res.status(201).json(formatted);
  } catch (err) {
    console.error("createGroupPost error:", err);
    return res.status(500).json({ message: "Failed to create group post" });
  }
}
