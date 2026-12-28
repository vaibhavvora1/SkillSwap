import { User } from '../modules/users/user.model.js';
import { AppError } from '../utils/AppError.js';
import { getAccessCookieName, verifyAccessToken } from '../utils/tokens.js';

export async function requireAuth(req, _res, next) {
  const token = req.cookies?.[getAccessCookieName()];
  if (!token) {
    return next(new AppError('UNAUTHENTICATED', 401, [], 'Authentication required'));
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    if (err?.name === 'TokenExpiredError') {
      return next(new AppError('TOKEN_EXPIRED', 401, [], 'Session expired'));
    }
    return next(new AppError('UNAUTHENTICATED', 401, [], 'Invalid session'));
  }

  if (!payload?.sub) {
    return next(new AppError('UNAUTHENTICATED', 401, [], 'Invalid session'));
  }

  const user = await User.findById(payload.sub).select('role status emailVerified').lean();
  if (!user) {
    return next(new AppError('UNAUTHENTICATED', 401, [], 'Account not found'));
  }
  if (user.status === 'suspended') {
    return next(new AppError('ACCOUNT_SUSPENDED', 403, [], 'Account is suspended'));
  }
  if (user.status !== 'active') {
    return next(new AppError('UNAUTHENTICATED', 401, [], 'Account is not active'));
  }

  req.user = {
    id: String(user._id),
    role: user.role,
    emailVerified: user.emailVerified,
    sessionFamily: payload.fam,
  };

  return next();
}

export function requireVerified(req, _res, next) {
  if (!req.user?.emailVerified) {
    return next(
      new AppError('EMAIL_NOT_VERIFIED', 403, [], 'Please verify your email to continue'),
    );
  }
  return next();
}

export async function optionalAuth(req, _res, next) {
  const token = req.cookies?.[getAccessCookieName()];
  if (!token) return next();

  try {
    const payload = verifyAccessToken(token);
    if (!payload?.sub) return next();
    const user = await User.findById(payload.sub).select('role status emailVerified').lean();
    if (user && user.status === 'active') {
      req.user = {
        id: String(user._id),
        role: user.role,
        emailVerified: user.emailVerified,
        sessionFamily: payload.fam,
      };
    }
  } catch {
    // Ignore invalid/expired token on optional-auth public routes
  }
  return next();
}
