import type { Request, Response, NextFunction } from 'express';
import type { AuthRequest } from '../../common/authMiddleware.js';
export declare class AuthController {
    static register(req: Request, res: Response, next: NextFunction): Promise<void>;
    static login(req: Request, res: Response, next: NextFunction): Promise<void>;
    static me(req: AuthRequest, res: Response, next: NextFunction): Promise<void>;
    static logout(_req: Request, res: Response): void;
}
//# sourceMappingURL=auth.controller.d.ts.map