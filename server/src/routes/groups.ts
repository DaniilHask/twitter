import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  listGroups,
  createGroup,
  getGroupById,
  joinGroup,
  leaveGroup,
  createGroupPost,
} from '../controllers/groupsController.js';
import { updateGroup } from '../controllers/groupsController.js';

const router = Router();

router.get('/', requireAuth, listGroups);
router.post('/', requireAuth, createGroup);
router.get('/:id', requireAuth, getGroupById);
router.post('/:id/join', requireAuth, joinGroup);
router.delete('/:id/leave', requireAuth, leaveGroup);
router.post('/:id/posts', requireAuth, createGroupPost);
router.patch('/:id', requireAuth, updateGroup);

export default router;