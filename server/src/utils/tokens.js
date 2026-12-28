import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const JWT_ISSUER = 'skillswap-api';
export const JWT_AUDIENCE = 'skillswap-client';

export function getAccessCookieName() {
  if (env.NODE_ENV !== 'production' || !env.COOKIE_SECURE) return 'sa_access';
  return env.COOKIE_DOMAIN ? '__Secure-sa_access' : '__Host-sa_access';
}

export function getRefreshCookieName() {
  return env.NODE_ENV === 'production' && env.COOKIE_SECURE
    ? '__Secure-sa_refresh'
    : 'sa_refresh';
}

export function signAccessToken({ userId, role, sessionFamily }) {
  return jwt.sign({ role, fam: sessionFamily }, env.ACCESS_TOKEN_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.ACCESS_TOKEN_TTL,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    subject: String(userId),
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.ACCESS_TOKEN_SECRET, {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

export function generateOpaqueToken(bytes = 48) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function setAuthCookies(res, { accessToken, refreshToken }) {
  const domain = env.COOKIE_DOMAIN || undefined;
  res.cookie(getAccessCookieName(), accessToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/',
    domain,
    maxAge: 15 * 60 * 1000,
  });

  res.cookie(getRefreshCookieName(), refreshToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/api/auth',
    domain,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookies(res) {
  const domain = env.COOKIE_DOMAIN || undefined;
  res.clearCookie(getAccessCookieName(), {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/',
    domain,
  });
  res.clearCookie(getRefreshCookieName(), {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/api/auth',
    domain,
  });
}
