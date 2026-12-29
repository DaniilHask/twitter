import { z } from "zod";

export const createGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Group name is required")
    .max(80, "The maximum group name length is 80 characters."),
  description: z.string().trim().max(500).nullable().optional(),
  avatarUrl: z.string().trim().nullable().optional(),
  bannerUrl: z.string().trim().nullable().optional(),
});

export const updateGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Group name cannot be empty")
    .max(80, "The maximum group name length is 80 characters.")
    .optional(),
  description: z.string().trim().max(500).nullable().optional(),
  avatarUrl: z.string().trim().nullable().optional(),
  bannerUrl: z.string().trim().nullable().optional(),
});

export const createGroupPostSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Post content is required")
    .max(280, "The maximum post length is 280 characters."),
  imageUrl: z.string().trim().nullable().optional(),
});

export const listGroupsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().max(100).optional(),
});

export type CreateGroupDto = z.infer<typeof createGroupSchema>;
export type UpdateGroupDto = z.infer<typeof updateGroupSchema>;
export type CreateGroupPostDto = z.infer<typeof createGroupPostSchema>;