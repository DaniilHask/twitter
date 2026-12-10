import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import type { User } from "./User.js";

@Entity("messages")
export class Message {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "text" })
  content: string;

  @Column({ type: "uuid" })
  senderId: string;

  @Column({ type: "uuid" })
  receiverId: string;

  @ManyToOne("User", (user: User) => user.sentMessages, { onDelete: "CASCADE" })
  @JoinColumn({ name: "senderId" })
  sender: User;

  @ManyToOne("User", (user: User) => user.receivedMessages, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "receiverId" })
  receiver: User;

  @CreateDateColumn()
  createdAt: Date;
}
