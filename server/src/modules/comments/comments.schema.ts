import { z } from "zod";

export const createCommentSchema = z.object({
  content: z
    .string({ error: "Comment content is required" })
    .trim()
    .min(1, "Comment content is required")
    .max(1000, "Comment must be no more than 1000 characters long"),
  parentId: z
    .string()
    .trim()
    .min(1, "Invalid parent comment id")
    .nullable()
    .optional(),
});

export type CreateCommentDto = z.infer<typeof createCommentSchema>;