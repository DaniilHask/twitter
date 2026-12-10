import { Post } from './Post.js';
import { Like } from './Like.js';
import { Follow } from './Follow.js';
import { Message } from './Message.js';
export declare class User {
    id: string;
    email: string;
    username: string;
    displayName: string;
    passwordHash?: string;
    googleId?: string;
    emailVerified: boolean;
    bio?: string;
    avatarUrl?: string;
    bannerUrl?: string;
    posts: Post[];
    likes: Like[];
    following: Follow[];
    followers: Follow[];
    sentMessages: Message[];
    receivedMessages: Message[];
    createdAt: Date;
    updatedAt: Date;
}
//# sourceMappingURL=User.d.ts.map