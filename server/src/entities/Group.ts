import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  type Relation,
} from "typeorm";
import type { User } from "./User.js";
import type { GroupMember } from "./GroupMember.js";
import type { Post } from "./Post.js";

@Entity("groups")
export class Group {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 80 })
  name!: string;

  @Column({ type: "varchar", unique: true, length: 60 })
  slug!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ type: "varchar", nullable: true })
  avatarUrl!: string | null;

  @Column({ type: "varchar", nullable: true })
  bannerUrl!: string | null;

  @Column({ type: "uuid" })
  ownerId!: string;

  @ManyToOne("User", { onDelete: "CASCADE" })
  @JoinColumn({ name: "ownerId" })
  owner!: Relation<User>;

  @OneToMany("GroupMember", "group")
  members!: Relation<GroupMember>[];

  @OneToMany("Post", "group")
  posts!: Relation<Post>[];

  @CreateDateColumn({ type: "timestamp" })
  createdAt!: Date;
}