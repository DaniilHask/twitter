import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from "typeorm";
import type { Post } from "./Post.js";
import type { Like } from "./Like.js";
import type { Follow } from "./Follow.js";
import type { Message } from "./Message.js";

@Entity("users")
export class User {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "varchar", unique: true })
  email: string;

  @Column({ type: "varchar", unique: true })
  username: string;

  @Column({ type: "varchar" })
  displayName: string;

  @Column({ type: "varchar", nullable: true, select: false })
  passwordHash?: string;

  @Column({ type: "int", default: 0 })
  tokenVersion!: number;

  @Column({ type: "varchar", nullable: true, select: false })
  passwordResetTokenHash?: string | null;

  @Column({ type: "timestamp", nullable: true, select: false })
  passwordResetExpiresAt?: Date | null;

  @Column({ type: "varchar", nullable: true, unique: true })
  googleId?: string;

  @Column({ type: "boolean", default: false })
  emailVerified: boolean;

  @Column({ type: "varchar", nullable: true })
  bio?: string;

  @Column({ type: "varchar", nullable: true })
  avatarUrl?: string;

  @Column({ type: "varchar", nullable: true })
  bannerUrl?: string;

  @OneToMany("Post", (post: Post) => post.author)
  posts: Post[];

  @OneToMany("Like", (like: Like) => like.user)
  likes: Like[];

  @OneToMany("Follow", (follow: Follow) => follow.follower)
  following: Follow[];

  @OneToMany("Follow", (follow: Follow) => follow.following)
  followers: Follow[];

  @OneToMany("Message", (message: Message) => message.sender)
  sentMessages: Message[];

  @OneToMany("Message", (message: Message) => message.receiver)
  receivedMessages: Message[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
