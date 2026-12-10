import { ZodError } from 'zod';
import { ApiError } from './ApiError.js';
export function errorHandler(err, _req, res, _next) {
    if (err instanceof ApiError) {
        res.status(err.statusCode).json({ message: err.message });
        return;
    }
    if (err instanceof ZodError) {
        res.status(400).json({
            message: 'Data validation error',
            errors: err.issues.map((i) => ({
                field: i.path.join('.'),
                message: i.message,
            })),
        });
        return;
    }
    console.error('Unhandled error:', err);
    res.status(500).json({ message: 'Internal server error' });
}
//# sourceMappingURL=errorHandler.js.map