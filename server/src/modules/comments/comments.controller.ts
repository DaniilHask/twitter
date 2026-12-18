import type { Response, NextFunction } from "express";
import type { AuthRequest } from "../../middlewares/auth.middleware.js";
import { CommentsService } from "./comments.service.js";
import { createCommentSchema } from "./comments.schema.js";

const commentsService = new CommentsService();

export class CommentsController {
  static async listByPost(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const postId = String(req.params.id ?? req.params.postId ?? "");
      const result = await commentsService.getPostComments(postId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  static async create(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const postId = String(req.params.id ?? req.params.postId ?? "");
      const dto = createCommentSchema.parse(req.body);
      const created = await commentsService.createComment(
        postId,
        req.userId!,
        dto,
      );
      res.status(201).json(created);
    } catch (error) {
      console.error("[CommentsController.create]", error);
      next(error);
    }
  }

  static async remove(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const commentId = String(req.params.commentId ?? "");
      const result = await commentsService.deleteComment(
        commentId,
        req.userId!,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
}
