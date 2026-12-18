import { z } from "zod";

export const createGroupSchema = z.object({
  name: z.string().trim().min(1, "Group name is required").max(100),
  description: z.string().trim().max(500).nullable().optional(),
  avatarUrl: z.string().trim().nullable().optional(),
  bannerUrl: z.string().trim().nullable().optional(),
});

export const updateGroupSchema = z.object({
  name: z.string().trim().min(1, "Group name cannot be empty").max(100).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  avatarUrl: z.string().trim().nullable().optional(),
  bannerUrl: z.string().trim().nullable().optional(),
});

export const createGroupPostSchema = z.object({
  content: z.string().trim().min(1, "Post content is required").max(2000),
  imageUrl: z.string().trim().nullable().optional(),
});

export type CreateGroupDto = z.infer<typeof createGroupSchema>;
export type UpdateGroupDto = z.infer<typeof updateGroupSchema>;
export type CreateGroupPostDto = z.infer<typeof createGroupPostSchema>;