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
let Follow = class Follow {
    followerId;
    followingId;
    follower;
    following;
    createdAt;
};
__decorate([
    PrimaryColumn({ type: 'uuid' }),
    __metadata("design:type", String)
], Follow.prototype, "followerId", void 0);
__decorate([
    PrimaryColumn({ type: 'uuid' }),
    __metadata("design:type", String)
], Follow.prototype, "followingId", void 0);
__decorate([
    ManyToOne(() => User, (user) => user.following, { onDelete: 'CASCADE' }),
    JoinColumn({ name: 'followerId' }),
    __metadata("design:type", User)
], Follow.prototype, "follower", void 0);
__decorate([
    ManyToOne(() => User, (user) => user.followers, { onDelete: 'CASCADE' }),
    JoinColumn({ name: 'followingId' }),
    __metadata("design:type", User)
], Follow.prototype, "following", void 0);
__decorate([
    CreateDateColumn(),
    __metadata("design:type", Date)
], Follow.prototype, "createdAt", void 0);
Follow = __decorate([
    Entity('follows')
], Follow);
export { Follow };
//# sourceMappingURL=Follow.js.map