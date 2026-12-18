import { z } from 'zod';

export const userIdParamSchema = z.object({
  userId: z.string().uuid('Invalid user ID format'),
});

export const sendMessageSchema = z.object({
  content: z
    .string({ error: 'Message content is required' })
    .trim()
    .min(1, 'Message cannot be empty')
    .max(2000, 'Message must be no more than 2000 characters long'),
});

export type SendMessageDto = z.infer<typeof sendMessageSchema>;
