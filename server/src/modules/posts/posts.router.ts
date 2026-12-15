import { Router } from 'express';
import { PostsController } from './posts.controller.js';
import { requireAuth } from '../../common/authMiddleware.js';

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

postsRouter.get('/:id/comments', PostsController.getComments);
postsRouter.post('/:id/comments', PostsController.createComment);
postsRouter.delete('/:id/comments/:commentId', PostsController.deleteComment);