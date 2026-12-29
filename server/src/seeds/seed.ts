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
  seed: 20261229,
  usersCount: 40,
  groupsCount: 15,
  totalPostsTarget: 240,
  repostsCount: 80,
  commentsPerHotPost: 4,
  commentsPerNormalPost: 1,
  messagesPerPair: 5,
  notificationsCount: 90,
  saveChunkSize: 100,
};

function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: T[], idx: number): T {
  return arr[((idx % arr.length) + arr.length) % arr.length];
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function clampPostContent(text: string): string {
  return text.length <= 280 ? text : `${text.slice(0, 277)}...`;
}

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

async function saveInChunks<T extends object>(
  repo: { save: (entities: T[]) => Promise<T[]> },
  entities: T[],
  chunkSize = SEED_CONFIG.saveChunkSize,
): Promise<T[]> {
  const saved: T[] = [];
  for (let i = 0; i < entities.length; i += chunkSize) {
    const batch = entities.slice(i, i + chunkSize);
    const res = await repo.save(batch);
    saved.push(...res);
  }
  return saved;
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
  const rand = createRng(SEED_CONFIG.seed);
  await AppDataSource.initialize();
  console.log("Seeding database with simulated activity...");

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
      bio: "TypeScript, Node.js, PostgreSQL, and clean architecture.",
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

  const users = await saveInChunks(
    userRepo,
    userPayloads.map((p, i) =>
      userRepo.create({
        ...p,
        passwordHash,
        emailVerified: true,
        avatarUrl: `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(p.username)}`,
        createdAt: hoursAgo(24 * 30 + i * 6),
      } as Partial<User>),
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

  const groups = await saveInChunks(
    groupRepo,
    Array.from({ length: SEED_CONFIG.groupsCount }, (_, g) => {
      const owner = pick(users, g);
      const name = (groupNames[g] ?? `Community ${g + 1}`).slice(0, 80);
      return groupRepo.create({
        name,
        slug: `${slugify(name)}_${g + 1}`,
        description: `Official discussions, benchmarks, and notes for ${name}.`,
        ownerId: owner.id,
        avatarUrl: `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(`group_${g + 1}`)}`,
        createdAt: hoursAgo(24 * 20 - g * 18),
      } as Partial<Group>);
    }),
  );

  const groupMemberships: GroupMember[] = [];
  const membershipKeys = new Set<string>();
  for (let g = 0; g < groups.length; g++) {
    const group = groups[g];
    const owner = users.find((u) => u.id === group.ownerId) ?? demoUser;
    const extraCount = 5 + Math.floor(rand() * 8);
    const members = [owner, demoUser];
    for (let m = 0; m < extraCount; m++) {
      members.push(pick(users, Math.floor(rand() * users.length) + g));
    }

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
  await saveInChunks(groupMemberRepo, groupMemberships);

  const follows: Follow[] = [];
  const followKeys = new Set<string>();
  for (let i = 0; i < users.length; i++) {
    const follower = users[i];
    const targets = [
      pick(users, i + 1),
      pick(users, i + 2),
      pick(users, i + 5),
      demoUser,
      ...(rand() > 0.4 ? [alice, bob] : []),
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
            createdAt: hoursAgo(24 * 14 * rand()),
          } as Partial<Follow>),
        );
      }
    }
  }
  await saveInChunks(followRepo, follows);

  const topics = [
    "#typescript #architecture",
    "#security #zod",
    "#postgres #backend",
    "#frontend #css",
    "#buildinpublic",
    "#linux #devops",
    "#gamedev #lore",
  ];

  const postTemplates = [
    (u: string, m: string, t: string, n: number) =>
      `#${n} Shipped a small fix with @${m}: tighter validation and fewer roundtrips ${t}`,
    (u: string, m: string, t: string, n: number) =>
      `Hot take from @${u}: boring SQL indexes beat clever caching 80% of the time. Thoughts, @${m}? ${t}`,
    (u: string, m: string, t: string, n: number) =>
      `Late-night debug log #${n}: reproduced edge case after checking headers with @${m} ${t}`,
    (u: string, m: string, t: string, n: number) =>
      `Weekly notes #${n} — keeping UI transitions snappy and forms keyboard-friendly (${t})`,
  ];

  const postEntities: Post[] = [];
  for (let i = 0; i < SEED_CONFIG.totalPostsTarget; i++) {
    const author = i < 12 && rand() > 0.5 ? demoUser : pick(users, Math.floor(rand() * users.length));
    const mention = pick(users, i + 3);
    const topic = pick(topics, Math.floor(rand() * topics.length));
    const isGroupPost = i % 4 === 0;
    const group = isGroupPost ? pick(groups, i) : null;

    // Распределение по времени: свежие посты вверху, старые — глубже в ленте
    const ageHours =
      i < 25
        ? rand() * 12
        : i < 90
          ? 12 + rand() * 72
          : 72 + rand() * 24 * 18;

    const rawContent = isGroupPost
      ? `[${group!.name}] Thread #${i + 1}: checking edge cases with @${mention.username} ${topic}`
      : pick(postTemplates, i)(author.username, mention.username, topic, i + 1);

    postEntities.push(
      postRepo.create({
        authorId: isGroupPost ? group!.ownerId : author.id,
        content: clampPostContent(rawContent),
        createdAt: hoursAgo(ageHours),
        ...(group
          ? ({
              groupId: group.id,
              postedAsGroup: true,
            } as Partial<Post>)
          : {}),
      } as Partial<Post>),
    );
  }

  const posts = await saveInChunks(postRepo, postEntities);

  // Неравномерная активность: первые ~15% постов получают повышенный интерес
  const likes: Like[] = [];
  const likeKeys = new Set<string>();
  for (let i = 0; i < posts.length; i++) {
    const post = posts[i];
    const isHot = i % 7 === 0 || post.authorId === demoUser.id;
    const fanCount = isHot ? 5 + Math.floor(rand() * 8) : Math.floor(rand() * 3);

    for (let k = 0; k < fanCount; k++) {
      const liker = pick(users, Math.floor(rand() * users.length) + k);
      if (liker.id === post.authorId) continue;
      const key = `${liker.id}:${post.id}`;
      if (!likeKeys.has(key)) {
        likeKeys.add(key);
        likes.push(
          likeRepo.create({
            userId: liker.id,
            postId: post.id,
            createdAt: hoursAgo(rand() * 72),
          } as Partial<Like>),
        );
      }
    }
  }
  await saveInChunks(likeRepo, likes);

  const reposts: Repost[] = [];
  const repostKeys = new Set<string>();
  for (let i = 0; i < SEED_CONFIG.repostsCount; i++) {
    const bucket = rand() > 0.35 ? Math.floor(rand() * 50) : Math.floor(rand() * posts.length);
    const targetPost = posts[bucket];
    const reposter = pick(users, i + 2);
    if (reposter.id === targetPost.authorId) continue;
    const key = `${reposter.id}:${targetPost.id}`;
    if (!repostKeys.has(key)) {
      repostKeys.add(key);
      reposts.push(
        repostRepo.create({
          userId: reposter.id,
          postId: targetPost.id,
          createdAt: hoursAgo(rand() * 96),
        } as Partial<Repost>),
      );
    }
  }
  await saveInChunks(repostRepo, reposts);

  const commentPhrases = [
    "Confirmed locally, looks solid.",
    "Did you measure p95 latency before/after?",
    "Worth adding an E2E regression test for this.",
    "Clean approach — easy to read in code review.",
  ];

  let commentsCreated = 0;
  for (let i = 0; i < posts.length; i++) {
    const post = posts[i];
    const isHot = i < 30 || i % 8 === 0;
    const count = isHot ? SEED_CONFIG.commentsPerHotPost : SEED_CONFIG.commentsPerNormalPost;
    if (!isHot && rand() > 0.45) continue;

    const roots: Comment[] = [];
    for (let c = 0; c < count; c++) {
      const author = pick(users, i + c + 1);
      const savedRoot = await commentRepo.save(
        commentRepo.create({
          postId: post.id,
          authorId: author.id,
          parentId: null,
          content: pick(commentPhrases, i + c),
          createdAt: hoursAgo(rand() * 48),
        } as Partial<Comment>),
      );
      roots.push(savedRoot);
      commentsCreated++;
    }

    if (isHot && roots.length > 0) {
      const replier = pick(users, i + 7);
      await commentRepo.save(
        commentRepo.create({
          postId: post.id,
          authorId: replier.id,
          parentId: roots[0].id,
          content: `Reply to @${pick(users, i + 1).username}: agreed, shipping it.`,
          createdAt: hoursAgo(rand() * 24),
        } as Partial<Comment>),
      );
      commentsCreated++;
    }
  }

  const partners = [alice, bob, elena, mark, kira, pick(users, 10), pick(users, 14)];
  const messageEntities: Message[] = [];
  for (let pIdx = 0; pIdx < partners.length; pIdx++) {
    const partner = partners[pIdx];
    for (let m = 0; m < SEED_CONFIG.messagesPerPair; m++) {
      const fromDemo = m % 2 === 0;
      messageEntities.push(
        messageRepo.create({
          senderId: fromDemo ? demoUser.id : partner.id,
          receiverId: fromDemo ? partner.id : demoUser.id,
          content: fromDemo
            ? `Hey ${partner.displayName}, checking DM #${m + 1}.`
            : `Got it, DM #${m + 1} looks good.`,
          createdAt: hoursAgo((partners.length - pIdx) * 6 + (SEED_CONFIG.messagesPerPair - m)),
        } as Partial<Message>),
      );
    }
  }
  await saveInChunks(messageRepo, messageEntities);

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
        isRead: n > 20 && n % 3 === 0,
        createdAt: hoursAgo(n * 3.5),
      } as Partial<Notification>),
    );
  }
  await saveInChunks(notificationRepo, notifications);

  console.log(
    `Seeding completed! Users: ${users.length}, Groups: ${groups.length}, Memberships: ${groupMemberships.length}, Posts: ${posts.length}, Likes: ${likes.length}, Reposts: ${reposts.length}, Comments: ${commentsCreated}, Messages: ${messageEntities.length}, Notifications: ${notifications.length}. Login: demo@example.com / demo12345`,
  );
  await AppDataSource.destroy();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});