import {
  Entity,
  PrimaryColumn,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from "typeorm";
import type { User } from "./User.js";

@Entity("follows")
export class Follow {
  @PrimaryColumn({ type: "uuid" })
  followerId: string;

  @PrimaryColumn({ type: "uuid" })
  followingId: string;

  @ManyToOne("User", (user: User) => user.following, { onDelete: "CASCADE" })
  @JoinColumn({ name: "followerId" })
  follower: User;

  @ManyToOne("User", (user: User) => user.followers, { onDelete: "CASCADE" })
  @JoinColumn({ name: "followingId" })
  following: User;

  @CreateDateColumn()
  createdAt: Date;
}
