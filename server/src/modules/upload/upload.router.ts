import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import {
  uploadImage,
  validateUploadedImageMagicBytes,
} from '../../middlewares/upload.middleware.js';

export const uploadRouter = Router();

uploadRouter.post(
  '/',
  requireAuth,
  uploadImage.single('image'),
  validateUploadedImageMagicBytes,
  (req, res) => {
    const file = req.file!;
    const baseUrl = process.env.API_URL || 'http://localhost:3000';
    const url = `${baseUrl}/uploads/${file.filename}`;
    res.status(201).json({ url });
  },
);