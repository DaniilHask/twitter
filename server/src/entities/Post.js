var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, OneToMany, JoinColumn, } from 'typeorm';
import { User } from './User.js';
import { Like } from './Like.js';
let Post = class Post {
    id;
    content;
    imageUrl;
    authorId;
    author;
    likes;
    createdAt;
};
__decorate([
    PrimaryGeneratedColumn('uuid'),
    __metadata("design:type", String)
], Post.prototype, "id", void 0);
__decorate([
    Column({ type: 'varchar', length: 280 }),
    __metadata("design:type", String)
], Post.prototype, "content", void 0);
__decorate([
    Column({ type: 'varchar', nullable: true }),
    __metadata("design:type", String)
], Post.prototype, "imageUrl", void 0);
__decorate([
    Column({ type: 'uuid' }),
    __metadata("design:type", String)
], Post.prototype, "authorId", void 0);
__decorate([
    ManyToOne(() => User, (user) => user.posts, { onDelete: 'CASCADE' }),
    JoinColumn({ name: 'authorId' }),
    __metadata("design:type", User)
], Post.prototype, "author", void 0);
__decorate([
    OneToMany(() => Like, (like) => like.post),
    __metadata("design:type", Array)
], Post.prototype, "likes", void 0);
__decorate([
    CreateDateColumn(),
    __metadata("design:type", Date)
], Post.prototype, "createdAt", void 0);
Post = __decorate([
    Entity('posts')
], Post);
export { Post };
//# sourceMappingURL=Post.js.map