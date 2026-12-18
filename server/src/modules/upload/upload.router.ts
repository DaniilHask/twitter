import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { uploadImage } from '../../middlewares/upload.middleware.js';
import { ApiError } from '../../utils/ApiError.js';

export const uploadRouter = Router();

uploadRouter.post('/', requireAuth, uploadImage.single('image'), (req, res) => {
  if (!req.file) {
    throw ApiError.badRequest('File not uploaded');
  }
  const baseUrl = process.env.API_URL || 'http://localhost:3000';
  const url = `${baseUrl}/uploads/${req.file.filename}`;
  res.status(201).json({ url });
});