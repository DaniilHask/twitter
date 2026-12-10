var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Entity, PrimaryColumn, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { User } from './User.js';
import { Post } from './Post.js';
let Like = class Like {
    userId;
    postId;
    user;
    post;
    createdAt;
};
__decorate([
    PrimaryColumn({ type: 'uuid' }),
    __metadata("design:type", String)
], Like.prototype, "userId", void 0);
__decorate([
    PrimaryColumn({ type: 'uuid' }),
    __metadata("design:type", String)
], Like.prototype, "postId", void 0);
__decorate([
    ManyToOne(() => User, (user) => user.likes, { onDelete: 'CASCADE' }),
    JoinColumn({ name: 'userId' }),
    __metadata("design:type", User)
], Like.prototype, "user", void 0);
__decorate([
    ManyToOne(() => Post, (post) => post.likes, { onDelete: 'CASCADE' }),
    JoinColumn({ name: 'postId' }),
    __metadata("design:type", Post)
], Like.prototype, "post", void 0);
__decorate([
    CreateDateColumn(),
    __metadata("design:type", Date)
], Like.prototype, "createdAt", void 0);
Like = __decorate([
    Entity('likes')
], Like);
export { Like };
//# sourceMappingURL=Like.js.map