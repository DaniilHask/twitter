import { User } from '../../entities/User.js';
import type { RegisterDto, LoginDto } from './auth.schema.js';
export declare class AuthService {
    private userRepo;
    private signToken;
    register(dto: RegisterDto): Promise<{
        user: {
            id: string;
            email: string;
            username: string;
            displayName: string;
            googleId?: string;
            emailVerified: boolean;
            bio?: string;
            avatarUrl?: string;
            bannerUrl?: string;
            posts: import("../../entities/Post.js").Post[];
            likes: import("../../entities/Like.js").Like[];
            following: import("../../entities/Follow.js").Follow[];
            followers: import("../../entities/Follow.js").Follow[];
            sentMessages: import("../../entities/Message.js").Message[];
            receivedMessages: import("../../entities/Message.js").Message[];
            createdAt: Date;
            updatedAt: Date;
        };
        token: string;
    }>;
    login(dto: LoginDto): Promise<{
        user: {
            id: string;
            email: string;
            username: string;
            displayName: string;
            googleId?: string;
            emailVerified: boolean;
            bio?: string;
            avatarUrl?: string;
            bannerUrl?: string;
            posts: import("../../entities/Post.js").Post[];
            likes: import("../../entities/Like.js").Like[];
            following: import("../../entities/Follow.js").Follow[];
            followers: import("../../entities/Follow.js").Follow[];
            sentMessages: import("../../entities/Message.js").Message[];
            receivedMessages: import("../../entities/Message.js").Message[];
            createdAt: Date;
            updatedAt: Date;
        };
        token: string;
    }>;
    getMe(userId: string): Promise<User>;
}
//# sourceMappingURL=auth.service.d.ts.map