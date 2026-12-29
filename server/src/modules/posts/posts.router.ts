import { Router } from "express";
import { PostsController } from "./posts.controller.js";
import {
  requireAuth,
  requireVerifiedEmail,
} from "../../middlewares/auth.middleware.js";
import { validateUuidParam } from "../../middlewares/validate-uuid.middleware.js";
import { commentsRouter } from "../comments/comments.router.js";

export const postsRouter = Router();

postsRouter.use(requireAuth);
postsRouter.param("id", validateUuidParam("id"));

postsRouter.post("/", requireVerifiedEmail, PostsController.create);
postsRouter.get("/feed", PostsController.getFeed);
postsRouter.get("/liked", PostsController.getLiked);
postsRouter.get("/hashtags/trending", PostsController.getTrendingHashtags);
postsRouter.get("/hashtag/:tag", PostsController.getByHashtag);
postsRouter.get("/", PostsController.search);

postsRouter.delete("/:id", requireVerifiedEmail, PostsController.delete);
postsRouter.post("/:id/like", requireVerifiedEmail, PostsController.like);
postsRouter.delete("/:id/like", requireVerifiedEmail, PostsController.unlike);

postsRouter.post("/:id/repost", requireVerifiedEmail, PostsController.repost);
postsRouter.delete("/:id/repost", requireVerifiedEmail, PostsController.unrepost);
postsRouter.post("/:id/view", PostsController.view);

postsRouter.use("/:id/comments", commentsRouter);