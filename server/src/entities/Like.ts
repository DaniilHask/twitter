import { Entity, PrimaryColumn, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import type { User } from './User.js';
import type { Post } from './Post.js';

@Entity('likes')
export class Like {
  @PrimaryColumn({ type: 'uuid' })
  userId: string;

  @PrimaryColumn({ type: 'uuid' })
  postId: string;

  @ManyToOne('User', (user: User) => user.likes, { onDelete: 'CASCADE' })
@JoinColumn({ name: 'userId' })
user: User;

@ManyToOne('Post', (post: Post) => post.likes, { onDelete: 'CASCADE' })
@JoinColumn({ name: 'postId' })
post: Post;

  @CreateDateColumn()
  createdAt: Date;
}