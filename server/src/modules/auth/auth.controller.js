import { AuthService } from './auth.service.js';
import { registerSchema, loginSchema } from './auth.schema.js';
const authService = new AuthService();
export class AuthController {
    static async register(req, res, next) {
        try {
            const dto = registerSchema.parse(req.body);
            const result = await authService.register(dto);
            res.status(201).json(result);
        }
        catch (error) {
            next(error);
        }
    }
    static async login(req, res, next) {
        try {
            const dto = loginSchema.parse(req.body);
            const result = await authService.login(dto);
            res.json(result);
        }
        catch (error) {
            next(error);
        }
    }
    static async me(req, res, next) {
        try {
            const user = await authService.getMe(req.userId);
            res.json(user);
        }
        catch (error) {
            next(error);
        }
    }
    static logout(_req, res) {
        res.clearCookie('connect.sid');
        res.status(204).end();
    }
}
//# sourceMappingURL=auth.controller.js.map