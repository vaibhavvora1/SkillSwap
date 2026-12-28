import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function getCsrfCookieName() {
  if (env.NODE_ENV !== 'production' || !env.COOKIE_SECURE) return 'sa_csrf';
  return env.COOKIE_DOMAIN ? '__Secure-sa_csrf' : '__Host-sa_csrf';
}

export function signCsrfSecret(secret) {
  return crypto.createHmac('sha256', env.CSRF_SECRET).update(secret).digest('hex');
}

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getRequestOrigin(req) {
  const origin = req.get('origin');
  if (origin) return origin;
  const referer = req.get('referer');
  if (!referer) return null;
  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}

export function issueCsrfToken(_req, res) {
  const secret = crypto.randomBytes(32).toString('base64url');
  const csrfToken = signCsrfSecret(secret);

  res.cookie(getCsrfCookieName(), secret, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/',
    domain: env.COOKIE_DOMAIN || undefined,
    maxAge: 24 * 60 * 60 * 1000,
  });

  res.status(200).json({
    success: true,
    data: { csrfToken },
  });
}

export function csrfGuard(req, _res, next) {
  if (!WRITE_METHODS.has(req.method)) return next();
  if (req.path === '/api/auth/csrf') return next();

  const isRegistration = req.method === 'POST' && req.path === '/api/auth/register';
  if (isRegistration) {
    req.registrationStage = 'csrf_validation';
    req.log?.info({ event: 'registration', stage: req.registrationStage }, 'Registration stage');
  }

  const origin = getRequestOrigin(req);
  const originAllowed = Boolean(origin && env.ALLOWED_ORIGINS.includes(origin));
  const csrfSecret = req.cookies?.[getCsrfCookieName()];
  const headerToken = req.get('x-csrf-token');

  if (isRegistration) {
    req.log?.info(
      {
        event: 'registration',
        stage: 'csrf_credentials_received',
        originPresent: Boolean(origin),
        originAllowed,
        csrfCookiePresent: Boolean(csrfSecret),
        csrfHeaderPresent: Boolean(headerToken),
      },
      'Registration CSRF credential status',
    );
  }

  if (!originAllowed) {
    return next(new AppError('CSRF_INVALID', 403, [], 'Invalid request origin'));
  }

  if (!csrfSecret || !headerToken) {
    return next(new AppError('CSRF_INVALID', 403, [], 'Missing CSRF token'));
  }

  const expected = signCsrfSecret(csrfSecret);
  if (!safeEqualHex(headerToken, expected)) {
    return next(new AppError('CSRF_INVALID', 403, [], 'Invalid CSRF token'));
  }

  if (isRegistration) {
    req.registrationStage = 'csrf_validation_completed';
    req.log?.info({ event: 'registration', stage: req.registrationStage }, 'Registration stage');
  }
  return next();
}
