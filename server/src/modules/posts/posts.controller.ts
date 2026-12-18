import type { Response, NextFunction } from "express";
import type { AuthRequest } from "../../middlewares/auth.middleware.js";
import { PostsService } from "./posts.service.js";
import { createPostSchema, paginationQuerySchema } from "./posts.schema.js";

const postsService = new PostsService();

export class PostsController {
  static async create(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const dto = createPostSchema.parse(req.body);
      const post = await postsService.create(req.userId!, dto);
      res.status(201).json(post);
    } catch (error) {
      next(error);
    }
  }

  static async getFeed(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { page, limit } = paginationQuerySchema.parse(req.query);
      const feed = await postsService.getFeed(req.userId!, page, limit);
      res.json(feed);
    } catch (error) {
      next(error);
    }
  }

  static async search(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { page, limit, search } = paginationQuerySchema.parse(req.query);
      const result = await postsService.searchPosts(
        req.userId!,
        page,
        limit,
        search,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  static async getTrendingHashtags(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ) {
    try {
      const rawLimit = Number(req.query.limit);
      const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 10;
      const tags = await postsService.getTrendingHashtags(limit);
      res.json(tags);
    } catch (error) {
      next(error);
    }
  }

  static async getByHashtag(
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ) {
    try {
      const { page, limit } = paginationQuerySchema.parse(req.query);
      const tag = decodeURIComponent(String(req.params.tag));
      const result = await postsService.getPostsByHashtag(
        tag,
        req.userId!,
        page,
        limit,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  static async getLiked(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { page, limit } = paginationQuerySchema.parse(req.query);
      const result = await postsService.getLikedPosts(req.userId!, page, limit);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  static async delete(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await postsService.delete(String(req.params.id), req.userId!);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  }

  static async like(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await postsService.likePost(
        String(req.params.id),
        req.userId!,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  static async unlike(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await postsService.unlikePost(
        String(req.params.id),
        req.userId!,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  static async repost(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await postsService.repostPost(
        String(req.params.id),
        req.userId!,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  static async unrepost(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await postsService.unrepostPost(
        String(req.params.id),
        req.userId!,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  static async view(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await postsService.recordView(
        String(req.params.id),
        req.userId!,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
}