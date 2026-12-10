import bcrypt from 'bcryptjs';
import { AppDataSource } from '../config/data-source.js';
import { User } from '../entities/User.js';
import { Post } from '../entities/Post.js';
import { Follow } from '../entities/Follow.js';
import { Like } from '../entities/Like.js';
async function seed() {
    await AppDataSource.initialize();
    console.log('Seeding database...');
    const userRepo = AppDataSource.getRepository(User);
    const postRepo = AppDataSource.getRepository(Post);
    const followRepo = AppDataSource.getRepository(Follow);
    const likeRepo = AppDataSource.getRepository(Like);
    await AppDataSource.query('TRUNCATE TABLE "likes", "follows", "messages", "posts", "users" CASCADE');
    const passwordHash = await bcrypt.hash('demo12345', 10);
    const demoUser = userRepo.create({
        email: 'demo@example.com',
        username: 'demo_user',
        displayName: 'Demo Developer',
        passwordHash,
        emailVerified: true,
        bio: 'Test account for checking the Twitter Clone project.',
    });
    const alice = userRepo.create({
        email: 'alice@example.com',
        username: 'alice_dev',
        displayName: 'Alice Code',
        passwordHash,
        emailVerified: true,
        bio: 'I write in TypeScript and love clean architecture.',
    });
    const bob = userRepo.create({
        email: 'bob@example.com',
        username: 'bob_sec',
        displayName: 'Bob Cyber',
        passwordHash,
        emailVerified: true,
        bio: 'Im learning Linux, networking, and web application security..',
    });
    await userRepo.save([demoUser, alice, bob]);
    await followRepo.save([
        followRepo.create({ followerId: demoUser.id, followingId: alice.id }),
        followRepo.create({ followerId: demoUser.id, followingId: bob.id }),
        followRepo.create({ followerId: alice.id, followingId: demoUser.id }),
    ]);
    const posts = await postRepo.save([
        postRepo.create({
            authorId: alice.id,
            content: 'I launched a new backend with Express + TypeORM! Migrations work like a clock.',
        }),
        postRepo.create({
            authorId: bob.id,
            content: 'Never store passwords in plain text and never push .env to GitHub!',
        }),
        postRepo.create({
            authorId: demoUser.id,
            content: 'My first tweet in the new app! Soon we\'ll integrate Socket.IO.',
        }),
    ]);
    await likeRepo.save(likeRepo.create({ userId: demoUser.id, postId: posts[0].id }));
    console.log('Seeding completed! Test login: demo@example.com / demo12345');
    await AppDataSource.destroy();
}
seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
});
//# sourceMappingURL=seed.js.map