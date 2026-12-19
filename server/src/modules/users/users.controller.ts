import type { Response, NextFunction } from "express";
import type { AuthRequest } from "../../middlewares/auth.middleware.js";
import { UsersService } from "./users.service.js";
import { updateProfileSchema, searchUsersQuerySchema } from "./users.schema.js";

const usersService = new UsersService();

export class UsersController {
  static async search(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { search, page, limit } = searchUsersQuerySchema.parse(req.query);
      const result = await usersService.searchUsers(search, page, limit);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  static async getProfile(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const profile = await usersService.getProfileByUsername(
        String(req.params.username),
        req.userId!,
      );
      res.json(profile);
    } catch (error) {
      next(error);
    }
  }

  static async updateMe(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const dto = updateProfileSchema.parse(req.body);
      const updated = await usersService.updateProfile(req.userId!, dto);
      res.json(updated);
    } catch (error) {
      next(error);
    }
  }

  static async follow(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await usersService.follow(
        req.userId!,
        String(req.params.id),
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  static async unfollow(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await usersService.unfollow(
        req.userId!,
        String(req.params.id),
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  static async getFollowing(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ) {
    try {
      const list = await usersService.getFollowingList(String(req.params.id));
      res.json(list);
    } catch (error) {
      next(error);
    }
  }
}
