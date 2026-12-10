import 'reflect-metadata';
import { DataSource } from 'typeorm';
import dotenv from 'dotenv';
import { User } from '../entities/User.js';
import { Post } from '../entities/Post.js';
import { Like } from '../entities/Like.js';
import { Follow } from '../entities/Follow.js';
import { Message } from '../entities/Message.js';
dotenv.config();
export const AppDataSource = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    synchronize: false,
    logging: process.env.NODE_ENV === 'development',
    entities: [User, Post, Like, Follow, Message],
    migrations: ['src/migrations/*.ts'],
});
//# sourceMappingURL=data-source.js.map