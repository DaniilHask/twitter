import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppDataSource } from '../../config/data-source.js';
import { User } from '../../entities/User.js';
import { ApiError } from '../../common/ApiError.js';
export class AuthService {
    userRepo = AppDataSource.getRepository(User);
    signToken(userId, rememberMe = false) {
        const expiresIn = rememberMe ? '30d' : '7d';
        return jwt.sign({ sub: userId }, process.env.JWT_SECRET, { expiresIn });
    }
    async register(dto) {
        const existingEmail = await this.userRepo.findOneBy({ email: dto.email.toLowerCase() });
        if (existingEmail) {
            throw ApiError.badRequest('Пользователь с таким email уже существует');
        }
        const existingUsername = await this.userRepo.findOneBy({ username: dto.username.toLowerCase() });
        if (existingUsername) {
            throw ApiError.badRequest('Этот username уже занят');
        }
        const passwordHash = await bcrypt.hash(dto.password, 10);
        const user = this.userRepo.create({
            email: dto.email.toLowerCase(),
            username: dto.username.toLowerCase(),
            displayName: dto.displayName,
            passwordHash,
            emailVerified: false, // Позже на Этапе 4 добавим подтверждение по почте
        });
        await this.userRepo.save(user);
        const token = this.signToken(user.id, false);
        const { passwordHash: _, ...safeUser } = user;
        return { user: safeUser, token };
    }
    async login(dto) {
        const identifier = dto.login.toLowerCase();
        // Ищем по email или username и явно запрашиваем passwordHash (т.к. в Entity стоит select: false)
        const user = await this.userRepo
            .createQueryBuilder('user')
            .addSelect('user.passwordHash')
            .where('user.email = :identifier OR user.username = :identifier', { identifier })
            .getOne();
        if (!user || !user.passwordHash) {
            throw ApiError.unauthorized('Неверный логин или пароль');
        }
        const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
        if (!isPasswordValid) {
            throw ApiError.unauthorized('Неверный логин или пароль');
        }
        const token = this.signToken(user.id, dto.rememberMe);
        const { passwordHash: _, ...safeUser } = user;
        return { user: safeUser, token };
    }
    async getMe(userId) {
        const user = await this.userRepo.findOneBy({ id: userId });
        if (!user) {
            throw ApiError.notFound('Пользователь не найден');
        }
        return user;
    }
}
//# sourceMappingURL=auth.service.js.map