import cors from 'cors';
import { AppError } from '../utils/AppError.js';
import { env } from './env.js';

export const CORS_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];
export const CORS_ALLOWED_HEADERS = [
  'Content-Type',
  'Authorization',
  'X-Requested-With',
  'X-CSRF-Token',
  'Idempotency-Key',
];

export function buildCorsOptions(allowedOrigins = env.ALLOWED_ORIGINS) {
  const allowlist = new Set(
    allowedOrigins.filter((origin) => typeof origin === 'string' && origin !== '*'),
  );

  return {
    origin(requestOrigin, callback) {
      // Allow server-to-server / non-browser requests without an Origin header.
      if (!requestOrigin) {
        return callback(null, true);
      }

      if (allowlist.has(requestOrigin)) {
        return callback(null, true);
      }

      return callback(new AppError('CORS_NOT_ALLOWED', 403, [], 'Origin not allowed by CORS'));
    },
    credentials: true,
    methods: CORS_METHODS,
    allowedHeaders: CORS_ALLOWED_HEADERS,
    exposedHeaders: ['Retry-After'],
    maxAge: 600,
    optionsSuccessStatus: 204,
  };
}

export const corsMiddleware = cors(buildCorsOptions(env.ALLOWED_ORIGINS));