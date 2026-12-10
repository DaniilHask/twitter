import { z } from 'zod';

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(50).optional(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(20)
    .regex(/^[a-zA-Z0-9_]+$/, 'Only Latin letters, numbers and _')
    .optional(),
  bio: z.string().trim().max(160, 'Maximum 160 characters').optional(),
  avatarUrl: z.string().url().nullable().optional(),
  bannerUrl: z.string().url().nullable().optional(),
});

export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;