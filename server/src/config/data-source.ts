import "reflect-metadata";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DataSource } from "typeorm";
import dotenv from "dotenv";
import { User } from "../entities/User.js";
import { Post } from "../entities/Post.js";
import { Like } from "../entities/Like.js";
import { Follow } from "../entities/Follow.js";
import { Message } from "../entities/Message.js";
import { Notification } from "../entities/Notification.js";
import { GroupMember } from "../entities/GroupMember.js";
import { Group } from "../entities/Group.js";
import { Repost } from "../entities/Repost.js";
import { PostView } from "../entities/PostView.js";
import { Comment } from "../entities/Comment.js";
import { CommentLike } from "../entities/CommentLike.js";

dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing in .env file");
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const AppDataSource = new DataSource({
  type: "postgres",
  url: process.env.DATABASE_URL,
  synchronize: false,
  logging: process.env.NODE_ENV === "development",
  entities: [User, Post, Like, Follow, Message, Notification, Group, GroupMember, Repost, Comment, PostView, CommentLike],
  migrations: [
    path.join(
      __dirname,
      process.env.NODE_ENV === "production"
        ? "../migrations/*.js"
        : "../migrations/*.ts",
    ),
  ],
});
