import type { Response, NextFunction } from "express";
import type { AuthRequest } from "../../middlewares/auth.middleware.js";
import { GroupsService } from "./groups.service.js";
import {
  createGroupSchema,
  updateGroupSchema,
  createGroupPostSchema,
  listGroupsQuerySchema,
} from "./groups.schema.js";

const groupsService = new GroupsService();

export class GroupsController {
 static async list(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { page, limit, search } = listGroupsQuerySchema.parse(req.query);
      const result = await groupsService.listGroups(
        req.userId,
        page,
        limit,
        search,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  static async create(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const dto = createGroupSchema.parse(req.body);
      const result = await groupsService.createGroup(req.userId!, dto);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async update(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const dto = updateGroupSchema.parse(req.body);
      const result = await groupsService.updateGroup(
        String(req.params.id),
        req.userId!,
        dto,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  static async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await groupsService.getGroupById(
        String(req.params.id),
        req.userId,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  static async join(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await groupsService.joinGroup(
        String(req.params.id),
        req.userId!,
      );
      const status = result.alreadyMember ? 200 : 201;
      res.status(status).json({
        message: result.message,
        isMember: result.isMember,
      });
    } catch (err) {
      next(err);
    }
  }

  static async leave(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await groupsService.leaveGroup(
        String(req.params.id),
        req.userId!,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  static async createPost(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const dto = createGroupPostSchema.parse(req.body);
      const result = await groupsService.createGroupPost(
        String(req.params.id),
        req.userId!,
        dto,
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
}
