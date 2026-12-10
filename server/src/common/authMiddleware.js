import jwt from 'jsonwebtoken';
import { ApiError } from './ApiError.js';
export function requireAuth(req, _res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw ApiError.unauthorized('Authorization token is missing');
    }
    const token = authHeader.split(' ')[1];
    if (!token) {
        throw ApiError.unauthorized('Invalid token format');
    }
    try {
        const secret = process.env.JWT_SECRET;
        const payload = jwt.verify(token, secret);
        req.userId = payload.sub;
        next();
    }
    catch {
        throw ApiError.unauthorized('Invalid or expired token');
    }
}
//# sourceMappingURL=authMiddleware.js.map