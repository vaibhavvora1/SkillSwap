import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { z } from 'zod';

const envPath = fs.existsSync(path.resolve(process.cwd(), '.env'))
  ? path.resolve(process.cwd(), '.env')
  : path.resolve(process.cwd(), 'server', '.env');

if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: envPath });
}

const secretSchema = (name) =>
  z
    .string({ required_error: `${name} is required` })
    .refine((val) => Buffer.byteLength(val, 'utf8') >= 32, {
      message: `${name} must be at least 32 bytes`,
    });

function parseOriginsList(raw) {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function isStrictOrigin(value) {
  if (value === '*') return false;
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.origin === value;
  } catch {
    return false;
  }
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    CLIENT_URL: z
      .string()
      .default('http://localhost:5173')
      .refine((val) => parseOriginsList(val).length > 0 && parseOriginsList(val).every(isStrictOrigin), {
        message: 'CLIENT_URL must contain valid http(s) origin(s) without trailing slashes or wildcards',
      }),
    CORS_ORIGINS: z
      .string()
      .optional()
      .refine((val) => !val || parseOriginsList(val).every(isStrictOrigin), {
        message: 'CORS_ORIGINS must contain valid http(s) origins without trailing slashes or wildcards',
      }),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
    RAZORPAY_KEY_ID: z.string().trim().optional().default(''),
    RAZORPAY_KEY_SECRET: z.string().trim().optional().default(''),
    RAZORPAY_WEBHOOK_SECRET: z.string().trim().optional().default(''),
    ACCESS_TOKEN_SECRET: secretSchema('ACCESS_TOKEN_SECRET'),
    CSRF_SECRET: secretSchema('CSRF_SECRET'),
    ACCESS_TOKEN_TTL: z.string().default('15m'),
    REFRESH_TOKEN_TTL: z.string().default('7d'),
    SIGNUP_BONUS_MINUTES: z.coerce.number().int().positive().default(180),
    DAILY_EARN_CAP_MINUTES: z.coerce.number().int().positive().default(480),
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => (v === undefined ? undefined : v === 'true')),
    COOKIE_DOMAIN: z.string().trim().default(''),
    BCRYPT_COST: z.coerce.number().int().min(10).max(15).default(12),
    EMAIL_MODE: z.enum(['console', 'smtp']).default('console'),
    DEV_AUTO_VERIFY: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_FROM: z.string().optional(),
    OWNER_NAME: z.string().trim().min(2).max(80).default('SkillSwap Owner'),
    OWNER_EMAIL: z.string().trim().toLowerCase().email().optional().or(z.literal('')),
    OWNER_PASSWORD: z.string().min(12).max(72).optional().or(z.literal('')),
    OWNER_ROLE: z.literal('owner').default('owner'),
  })
  .transform((data) => {
    const clientOrigins = parseOriginsList(data.CLIENT_URL);
    const extraOrigins = parseOriginsList(data.CORS_ORIGINS);
    const ALLOWED_ORIGINS = Array.from(new Set([...clientOrigins, ...extraOrigins]));

    return {
      ...data,
      CLIENT_URL: clientOrigins[0],
      ALLOWED_ORIGINS,
      COOKIE_SECURE:
        data.COOKIE_SECURE !== undefined ? data.COOKIE_SECURE : data.NODE_ENV === 'production',
    };
  })
  .refine((data) => data.ACCESS_TOKEN_SECRET !== data.CSRF_SECRET, {
    message: 'ACCESS_TOKEN_SECRET and CSRF_SECRET must be different',
    path: ['CSRF_SECRET'],
  })
  .refine(
    (data) =>
      data.EMAIL_MODE !== 'smtp' ||
      Boolean(data.SMTP_HOST && data.SMTP_USER && data.SMTP_PASS && data.SMTP_FROM),
    {
      message: 'EMAIL_MODE=smtp requires SMTP_HOST, SMTP_USER, SMTP_PASS, and SMTP_FROM',
      path: ['EMAIL_MODE'],
    },
  )
  .refine(
    (data) =>
      data.NODE_ENV !== 'production' ||
      (data.EMAIL_MODE === 'smtp' && !data.DEV_AUTO_VERIFY && data.COOKIE_SECURE),
    {
      message: 'Production requires EMAIL_MODE=smtp, COOKIE_SECURE=true, and DEV_AUTO_VERIFY=false',
      path: ['NODE_ENV'],
    },
  )
  .refine(
    (data) => {
      const configured = [data.RAZORPAY_KEY_ID, data.RAZORPAY_KEY_SECRET, data.RAZORPAY_WEBHOOK_SECRET]
        .filter(Boolean).length;
      return data.NODE_ENV !== 'production' ? configured === 0 || configured === 3 : configured === 3;
    },
    {
      message: 'Configure all three Razorpay credentials together; production requires payment credentials',
      path: ['RAZORPAY_KEY_ID'],
    },
  )
  .refine(
    (data) => data.NODE_ENV !== 'production' || data.RAZORPAY_KEY_ID.startsWith('rzp_live_'),
    {
      message: 'Production must use explicitly configured Razorpay live credentials',
      path: ['RAZORPAY_KEY_ID'],
    },
  )
  .refine(
    (data) => data.NODE_ENV !== 'development' || !data.RAZORPAY_KEY_ID || data.RAZORPAY_KEY_ID.startsWith('rzp_test_'),
    {
      message: 'Development must use Razorpay test credentials',
      path: ['RAZORPAY_KEY_ID'],
    },
  );

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Environment validation failed:\n${issues}`);
}

export const env = parsed.data;
