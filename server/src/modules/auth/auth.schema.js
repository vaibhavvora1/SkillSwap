import { z } from 'zod';

const COMMON_PASSWORDS = new Set([
  'password',
  'password123',
  '12345678',
  '123456789',
  '1234567890',
  'qwerty123',
  'letmein123',
  'welcome123',
  'admin1234',
  'skillswap',
  'skillswap123',
  'iloveyou1',
  'changeme1',
]);

const emailField = z.string().trim().toLowerCase().email('Invalid email').max(254);

const passwordField = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .refine((val) => !COMMON_PASSWORDS.has(val.toLowerCase()), {
    message: 'Password is too common',
  });

export const registerSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2, 'Name is too short').max(80, 'Name is too long'),
      email: emailField,
      password: passwordField,
    })
    .strict()
    .refine(
      (data) =>
        data.password.toLowerCase() !== data.email.toLowerCase() &&
        data.password.toLowerCase() !== data.name.toLowerCase(),
      {
        message: 'Password cannot match your name or email',
        path: ['password'],
      },
    ),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});

export const loginSchema = z.object({
  body: z
    .object({
      email: emailField,
      password: z.string().min(1, 'Password is required').max(72, 'Password is too long'),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});

export const verifyEmailSchema = z.object({
  body: z
    .object({
      token: z.string().min(16, 'Invalid verification token').max(256),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});

export const emailOnlySchema = z.object({
  body: z
    .object({
      email: emailField,
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});

export const resetPasswordSchema = z.object({
  body: z
    .object({
      token: z.string().min(16, 'Invalid reset token').max(256),
      password: passwordField,
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});

export const changePasswordSchema = z.object({
  body: z
    .object({
      currentPassword: z.string().min(1, 'Current password is required').max(72),
      newPassword: passwordField,
    })
    .strict(),
  query: z.object({}).strict().optional(),
  params: z.object({}).strict().optional(),
});
