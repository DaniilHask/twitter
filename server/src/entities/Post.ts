import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from "typeorm";
import type { User } from "./User.js";
import type { Like } from "./Like.js";

@Entity("posts")
export class Post {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "varchar", length: 280 })
  content: string;

  @Column({ type: "varchar", nullable: true })
  imageUrl?: string;

  @Column({ type: "uuid" })
  authorId: string;

  @ManyToOne("User", (user: User) => user.posts, { onDelete: "CASCADE" })
  @JoinColumn({ name: "authorId" })
  author: User;

  @OneToMany("Like", (like: Like) => like.post)
  likes: Like[];

  @CreateDateColumn()
  createdAt: Date;
}
