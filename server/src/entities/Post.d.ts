import { User } from './User.js';
import { Like } from './Like.js';
export declare class Post {
    id: string;
    content: string;
    imageUrl?: string;
    authorId: string;
    author: User;
    likes: Like[];
    createdAt: Date;
}
//# sourceMappingURL=Post.d.ts.map