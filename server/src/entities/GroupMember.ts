import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
  type Relation,
} from 'typeorm';
import type { User } from './User.js';
import type { Group } from './Group.js';

@Entity('group_members')
@Unique(['groupId', 'userId'])
export class GroupMember {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  groupId!: string;

  @Column({ type: 'uuid' })
  userId!: string;

  @Column({ type: 'varchar', default: 'member' })
  role!: 'owner' | 'member';

  @ManyToOne('Group', 'members', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'groupId' })
  group!: Relation<Group>;

  @ManyToOne('User', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: Relation<User>;

  @CreateDateColumn()
  joinedAt!: Date;
}