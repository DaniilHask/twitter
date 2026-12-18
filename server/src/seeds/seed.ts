import bcrypt from "bcryptjs";
import { AppDataSource } from "../config/data-source.js";
import { User } from "../entities/User.js";
import { Post } from "../entities/Post.js";
import { Follow } from "../entities/Follow.js";
import { Like } from "../entities/Like.js";
import { Comment } from "../entities/Comment.js";
import { Message } from "../entities/Message.js";
import { Repost } from "../entities/Repost.js";
import { Group } from "../entities/Group.js";
import { GroupMember } from "../entities/GroupMember.js";
import { Notification } from "../entities/Notification.js";

const SEED_CONFIG = {
  usersCount: 35,
  groupsCount: 15,
  totalPostsTarget: 200,
  repostsCount: 45,
  commentsPerSamplePost: 2,
  messagesPerPair: 3,
  notificationsCount: 60,
};

function pick<T>(arr: T[], idx: number): T {
  return arr[((idx % arr.length) + arr.length) % arr.length];
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

async function truncateExistingTables() {
  const candidates = [
    "notifications",
    "post_views",
    "reposts",
    "comments",
    "likes",
    "follows",
    "messages",
    "group_members",
    "groups",
    "posts",
    "users",
  ];

  const existing: string[] = [];
  for (const table of candidates) {
    const rows: Array<{ exists: boolean }> = await AppDataSource.query(
      `SELECT to_regclass($1) IS NOT NULL AS exists`,
      [`public.${table}`],
    );
    if (rows[0]?.exists) {
      existing.push(`"${table}"`);
    }
  }

  if (existing.length > 0) {
    await AppDataSource.query(
      `TRUNCATE TABLE ${existing.join(", ")} RESTART IDENTITY CASCADE`,
    );
  }
}

async function seed() {
  await AppDataSource.initialize();
  console.log("Seeding database...");

  await truncateExistingTables();

  const userRepo = AppDataSource.getRepository(User);
  const postRepo = AppDataSource.getRepository(Post);
  const followRepo = AppDataSource.getRepository(Follow);
  const likeRepo = AppDataSource.getRepository(Like);
  const commentRepo = AppDataSource.getRepository(Comment);
  const messageRepo = AppDataSource.getRepository(Message);
  const repostRepo = AppDataSource.getRepository(Repost);
  const groupRepo = AppDataSource.getRepository(Group);
  const groupMemberRepo = AppDataSource.getRepository(GroupMember);
  const notificationRepo = AppDataSource.getRepository(Notification);

  const passwordHash = await bcrypt.hash("demo12345", 10);

  const baseProfiles = [
    {
      email: "demo@example.com",
      username: "demo_user",
      displayName: "Demo Developer",
      bio: "Test account for checking the KoVa / Twitter Clone project.",
    },
    {
      email: "alice@example.com",
      username: "alice_dev",
      displayName: "Alice Code",
      bio: "TypeScript, NestJS, PostgreSQL, and clean architecture.",
    },
    {
      email: "bob@example.com",
      username: "bob_sec",
      displayName: "Bob Cyber",
      bio: "Linux, network traffic analysis, OSINT, and appsec.",
    },
    {
      email: "elena@example.com",
      username: "elena_ui",
      displayName: "Elena Design",
      bio: "Design systems, Tailwind, motion, and accessible forms.",
    },
    {
      email: "mark@example.com",
      username: "mark_ops",
      displayName: "Mark Infra",
      bio: "Docker, reverse proxies, Postgres tuning, and observability.",
    },
    {
      email: "kira@example.com",
      username: "kira_notes",
      displayName: "Kira Writes",
      bio: "Dark fantasy worldbuilding, notes, and short threads.",
    },
  ];

  const notificationSpecs: Array<{
    type: "NEW_POST" | "NEW_MESSAGE" | "NEW_GROUP_POST";
    message: (actorName: string) => string;
    link: (actorId: string, postId: string, groupId?: string) => string;
  }> = [
    {
      type: "NEW_POST",
      message: (actorName) => `${actorName} published a new post.`,
      link: (_actorId, postId) => `/posts/${postId}`,
    },
    {
      type: "NEW_MESSAGE",
      message: (actorName) => `${actorName} sent you a direct message.`,
      link: (actorId) => `/messages?user=${actorId}`,
    },
    {
      type: "NEW_GROUP_POST",
      message: (actorName) => `${actorName} published a post in a group.`,
      link: (_actorId, postId, groupId) =>
        groupId ? `/groups/${groupId}` : `/posts/${postId}`,
    },
  ];

  const roles = [
    "Backend Eng",
    "Frontend Dev",
    "Sec Researcher",
    "Systems Analyst",
    "QA Lead",
    "Game Dev",
    "Data Engineer",
    "DevOps",
  ];

  const userPayloads = [...baseProfiles];
  for (let i = baseProfiles.length; i < SEED_CONFIG.usersCount; i++) {
    const idx = i + 1;
    const role = pick(roles, i);
    userPayloads.push({
      email: `user${idx}@example.com`,
      username: `kova_user_${idx}`,
      displayName: `${role} #${idx}`,
      bio: `${role} in KoVa community. Building, testing, and shipping.`,
    });
  }

  const users = await userRepo.save(
    userPayloads.map((p) =>
      userRepo.create({
        ...p,
        passwordHash,
        emailVerified: true,
        avatarUrl: `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(p.username)}`,
      }),
    ),
  );

  const [demoUser, alice, bob, elena, mark, kira] = users;

  const groupNames = [
    "TypeScript Guild",
    "AppSec & OSINT Lab",
    "PostgreSQL Internals",
    "UI Motion & CSS",
    "Dark Fantasy Lore",
    "Indie Game Devs",
    "Linux & Tmux",
    "Node & NestJS",
    "System Design",
    "Reverse Engineering",
    "Open Source Notes",
    "Code Review Club",
    "Distributed Systems",
    "Terminal Craft",
    "KoVa Beta Testers",
  ];

  const groups: Group[] = [];
  for (let g = 0; g < SEED_CONFIG.groupsCount; g++) {
    const owner = pick(users, g);
    const name = groupNames[g] ?? `Community ${g + 1}`;
    const createdGroup = await groupRepo.save(
      groupRepo.create({
        name,
        slug: `${slugify(name)}_${g + 1}`,
        description: `Official discussions, benchmarks, and notes for ${name}.`,
        ownerId: owner.id,
        avatarUrl: `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(`group_${g + 1}`)}`,
      } as Partial<Group>),
    );
    groups.push(createdGroup);
  }

  const groupMemberships: GroupMember[] = [];
  const membershipKeys = new Set<string>();
  for (let g = 0; g < groups.length; g++) {
    const group = groups[g];
    const owner = users.find((u) => u.id === group.ownerId) ?? demoUser;
    const members = [
      owner,
      demoUser,
      pick(users, g + 1),
      pick(users, g + 3),
      pick(users, g + 7),
      pick(users, g + 11),
      pick(users, g + 17),
    ];

    for (const member of members) {
      const key = `${group.id}:${member.id}`;
      if (!membershipKeys.has(key)) {
        membershipKeys.add(key);
        groupMemberships.push(
          groupMemberRepo.create({
            groupId: group.id,
            userId: member.id,
          } as Partial<GroupMember>),
        );
      }
    }
  }
  await groupMemberRepo.save(groupMemberships);

  // 3. Подписки
  const follows: Follow[] = [];
  const followKeys = new Set<string>();
  for (let i = 0; i < users.length; i++) {
    const follower = users[i];
    const targets = [
      pick(users, i + 1),
      pick(users, i + 2),
      pick(users, i + 5),
      demoUser,
    ];
    for (const target of targets) {
      if (target.id === follower.id) continue;
      const key = `${follower.id}:${target.id}`;
      if (!followKeys.has(key)) {
        followKeys.add(key);
        follows.push(
          followRepo.create({
            followerId: follower.id,
            followingId: target.id,
          }),
        );
      }
    }
  }
  await followRepo.save(follows);

  const topics = [
    "#typescript #architecture",
    "#security #zod",
    "#postgres #backend",
    "#frontend #css",
    "#buildinpublic",
    "#linux #devops",
    "#gamedev #lore",
  ];

  const postEntities: Post[] = [];
  for (let i = 0; i < SEED_CONFIG.totalPostsTarget; i++) {
    const author = pick(users, i);
    const mention = pick(users, i + 3);
    const topic = pick(topics, i);
    const isGroupPost = i % 4 === 0;
    const group = isGroupPost ? pick(groups, i) : null;

    const content = isGroupPost
      ? `[${group!.name}] Thread #${i + 1}: checking edge cases with @${mention.username} ${topic}`
      : `Post #${i + 1} from @${author.username}: validating inputs, caching, and keeping UI responsive for @${mention.username} ${topic}`;

    postEntities.push(
      postRepo.create({
        authorId: isGroupPost ? group!.ownerId : author.id,
        content,
        ...(group
          ? ({
              groupId: group.id,
              postedAsGroup: true,
            } as Partial<Post>)
          : {}),
      }),
    );
  }

  const posts = await postRepo.save(postEntities);

  const likes: Like[] = [];
  const likeKeys = new Set<string>();
  for (let i = 0; i < posts.length; i++) {
    const post = posts[i];
    const likers = [
      pick(users, i + 1),
      pick(users, i + 4),
      ...(i % 3 === 0 ? [demoUser] : []),
    ];
    for (const liker of likers) {
      if (liker.id === post.authorId) continue;
      const key = `${liker.id}:${post.id}`;
      if (!likeKeys.has(key)) {
        likeKeys.add(key);
        likes.push(likeRepo.create({ userId: liker.id, postId: post.id }));
      }
    }
  }
  await likeRepo.save(likes);

  const reposts: Repost[] = [];
  const repostKeys = new Set<string>();
  for (let i = 0; i < SEED_CONFIG.repostsCount; i++) {
    const targetPost = pick(posts, i * 3);
    const reposter = pick(users, i + 2);
    if (reposter.id === targetPost.authorId) continue;
    const key = `${reposter.id}:${targetPost.id}`;
    if (!repostKeys.has(key)) {
      repostKeys.add(key);
      reposts.push(
        repostRepo.create({
          userId: reposter.id,
          postId: targetPost.id,
        } as Partial<Repost>),
      );
    }
  }
  await repostRepo.save(reposts);

  const commentSampleLimit = Math.min(posts.length, 60);
  let commentsCreated = 0;
  for (let i = 0; i < commentSampleLimit; i++) {
    const post = posts[i];
    const roots: Comment[] = [];

    for (let c = 0; c < SEED_CONFIG.commentsPerSamplePost; c++) {
      const author = pick(users, i + c + 1);
      const savedRoot = await commentRepo.save(
        commentRepo.create({
          postId: post.id,
          authorId: author.id,
          parentId: null,
          content:
            c === 0
              ? `Confirmed on post #${i + 1}, looks clean.`
              : `Worth adding a regression test for this case.`,
        }),
      );
      roots.push(savedRoot);
      commentsCreated++;
    }

    const replier = pick(users, i + 7);
    await commentRepo.save(
      commentRepo.create({
        postId: post.id,
        authorId: replier.id,
        parentId: roots[0].id,
        content: `Reply to @${pick(users, i + 1).username}: agreed.`,
      }),
    );
    commentsCreated++;
  }

  const partners = [alice, bob, elena, mark, kira];
  const messageEntities: Message[] = [];
  for (const partner of partners) {
    for (let m = 0; m < SEED_CONFIG.messagesPerPair; m++) {
      const fromDemo = m % 2 === 0;
      messageEntities.push(
        messageRepo.create({
          senderId: fromDemo ? demoUser.id : partner.id,
          receiverId: fromDemo ? partner.id : demoUser.id,
          content: fromDemo
            ? `Hey ${partner.displayName}, checking DM #${m + 1}.`
            : `Got it, DM #${m + 1} looks good.`,
        }),
      );
    }
  }
  await messageRepo.save(messageEntities);

  const types = ["like", "repost", "comment", "follow"] as const;
  const notifications: Notification[] = [];
  for (let n = 0; n < SEED_CONFIG.notificationsCount; n++) {
    const actor = pick(users, n + 1);
    const post = pick(posts, n * 2);
    const group = pick(groups, n);
    const spec = pick(notificationSpecs, n);

    notifications.push(
      notificationRepo.create({
        recipientId: demoUser.id,
        actorId: actor.id,
        type: spec.type,
        message: spec.message(actor.displayName),
        link: spec.link(actor.id, post.id, group.id),
        isRead: n % 3 === 0,
      }),
    );
  }
  await notificationRepo.save(notifications);

  console.log(
    `Seeding completed! Users: ${users.length}, Groups: ${groups.length}, Memberships: ${groupMemberships.length}, Posts: ${posts.length}, Likes: ${likes.length}, Reposts: ${reposts.length}, Comments: ${commentsCreated}, Messages: ${messageEntities.length}, Notifications: ${notifications.length}. Login: demo@example.com / demo12345`,
  );
  await AppDataSource.destroy();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
