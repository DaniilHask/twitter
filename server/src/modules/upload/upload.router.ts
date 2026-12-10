import { Router } from 'express';
import { requireAuth } from '../../common/authMiddleware.js';
import { uploadImage } from '../../common/uploadMiddleware.js';
import { ApiError } from '../../common/ApiError.js';

export const uploadRouter = Router();

uploadRouter.post('/', requireAuth, uploadImage.single('image'), (req, res) => {
  if (!req.file) {
    throw ApiError.badRequest('File not uploaded');
  }
  const baseUrl = process.env.API_URL || 'http://localhost:3000';
  const url = `${baseUrl}/uploads/${req.file.filename}`;
  res.status(201).json({ url });
});