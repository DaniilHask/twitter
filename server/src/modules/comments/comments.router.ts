import { Router } from "express";
import { CommentsController } from "./comments.controller.js";
import { requireAuth } from "../../middlewares/auth.middleware.js";

export const commentsRouter = Router({ mergeParams: true });

commentsRouter.use(requireAuth);

commentsRouter.get("/", CommentsController.listByPost);
commentsRouter.post("/", CommentsController.create);
commentsRouter.delete("/:commentId", CommentsController.remove);
commentsRouter.post("/:commentId/like", CommentsController.like);
commentsRouter.delete("/:commentId/like", CommentsController.unlike);