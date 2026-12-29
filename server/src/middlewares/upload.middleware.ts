import path from 'node:path';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

const uploadDir = path.resolve('uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

type ImageFormat = 'jpeg' | 'png' | 'webp' | 'gif';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

const FORMAT_TO_EXT: Record<ImageFormat, string> = {
  jpeg: '.jpg',
  png: '.png',
  webp: '.webp',
  gif: '.gif',
};

function detectImageFormat(buffer: Buffer): ImageFormat | null {
  if (buffer.length < 12) return null;

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  const header6 = buffer.subarray(0, 6).toString('ascii');
  if (header6 === 'GIF87a' || header6 === 'GIF89a') {
    return 'gif';
  }

  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return 'webp';
  }

  return null;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.bin';
    const uniqueName = `${Date.now()}-${crypto.randomUUID()}${safeExt}`;
    cb(null, uniqueName);
  },
});

export const uploadImage = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
      cb(ApiError.badRequest('Only images are allowed (JPEG, PNG, WEBP, GIF)'));
      return;
    }
    cb(null, true);
  },
});

async function safeUnlink(filePath: string): Promise<void> {
  try {
    await fsp.unlink(filePath);
  } catch {
  }
}

export async function validateUploadedImageMagicBytes(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const file = req.file;
  if (!file) {
    next(ApiError.badRequest('File not uploaded'));
    return;
  }

  const filePath = file.path;

  try {
    const handle = await fsp.open(filePath, 'r');
    let header: Buffer;
    try {
      header = Buffer.alloc(12);
      const { bytesRead } = await handle.read(header, 0, 12, 0);
      header = header.subarray(0, bytesRead);
    } finally {
      await handle.close();
    }

    const detectedFormat = detectImageFormat(header);
    if (!detectedFormat) {
      await safeUnlink(filePath);
      next(ApiError.badRequest('Invalid image file content (magic bytes mismatch)'));
      return;
    }

    const expectedExt = FORMAT_TO_EXT[detectedFormat];
    const currentExt = path.extname(file.filename).toLowerCase();

    if (currentExt !== expectedExt && !(detectedFormat === 'jpeg' && currentExt === '.jpeg')) {
      const normalizedFilename = `${path.basename(file.filename, currentExt)}${expectedExt}`;
      const normalizedPath = path.join(uploadDir, normalizedFilename);
      await fsp.rename(filePath, normalizedPath);
      file.filename = normalizedFilename;
      file.path = normalizedPath;
    }

    next();
  } catch (err) {
    await safeUnlink(filePath);
    next(err);
  }
}