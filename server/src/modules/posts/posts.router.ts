import { Router } from 'express';
import { PostsController } from './posts.controller.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { commentsRouter } from '../comments/comments.router.js';

export const postsRouter = Router();

postsRouter.use(requireAuth);

postsRouter.post('/', PostsController.create);
postsRouter.get('/feed', PostsController.getFeed);
postsRouter.get('/liked', PostsController.getLiked);
postsRouter.get('/hashtags/trending', PostsController.getTrendingHashtags);
postsRouter.get('/hashtag/:tag', PostsController.getByHashtag);
postsRouter.get('/', PostsController.search);

postsRouter.delete('/:id', PostsController.delete);
postsRouter.post('/:id/like', PostsController.like);
postsRouter.delete('/:id/like', PostsController.unlike);

postsRouter.post('/:id/repost', PostsController.repost);
postsRouter.delete('/:id/repost', PostsController.unrepost);
postsRouter.post('/:id/view', PostsController.view);

postsRouter.use("/:id/comments", commentsRouter);