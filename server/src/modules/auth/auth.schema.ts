import { z } from 'zod';

const emailRule = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .min(5, 'Email is too short')
  .max(254, 'Email must be no more than 254 characters long')
  .email('Invalid email format');

const passwordRule = z
  .string({ error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must be no more than 128 characters long');

export const registerSchema = z.object({
  email: emailRule,
  username: z
    .string({ error: 'Username is required' })
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters long')
    .max(20, 'Username must be no more than 20 characters long')
    .regex(
      /^[a-z0-9_]+$/,
      'Only Latin letters, numbers and underscores are allowed',
    ),
  displayName: z
    .string({ error: 'Display name is required' })
    .trim()
    .min(1, 'Display name is required')
    .max(50, 'Display name must be no more than 50 characters long'),
  password: passwordRule,
});

export const loginSchema = z.object({
  login: z.string().trim().min(1, 'Email or username is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false),
});

export const forgotPasswordSchema = z.object({
  email: emailRule,
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, 'Reset token is required'),
  newPassword: passwordRule,
});

export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
