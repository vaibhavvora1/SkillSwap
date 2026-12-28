import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

function makeRateLimitHandler(windowSec) {
  return (_req, res) => {
    if (!res.getHeader('Retry-After')) {
      res.setHeader('Retry-After', String(windowSec));
    }
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
        details: [],
      },
    });
  };
}

const skipIfDisabled = (req) => req.app?.get('testSkipRateLimit') === true;

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  skip: skipIfDisabled,
  handler: makeRateLimitHandler(15 * 60),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  skip: skipIfDisabled,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return `${ipKeyGenerator(req.ip)}:${email}`;
  },
  handler: makeRateLimitHandler(15 * 60),
});

export const forgotResendLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  skip: skipIfDisabled,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return `${ipKeyGenerator(req.ip)}:${email}`;
  },
  handler: makeRateLimitHandler(60 * 60),
});

export const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  skip: skipIfDisabled,
  handler: makeRateLimitHandler(15 * 60),
});

export const suggestSkillLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  skip: skipIfDisabled,
  keyGenerator: (req) => (req.user?.id ? `user:${req.user.id}` : ipKeyGenerator(req.ip)),
  handler: makeRateLimitHandler(24 * 60 * 60),
});

export const exchangeRequestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  skip: skipIfDisabled,
  keyGenerator: (req) => (req.user?.id ? `user:${req.user.id}` : ipKeyGenerator(req.ip)),
  handler: makeRateLimitHandler(60 * 60),
});

export const paymentsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  skip: skipIfDisabled,
  keyGenerator: (req) => (req.user?.id ? `user:${req.user.id}` : ipKeyGenerator(req.ip)),
  handler: makeRateLimitHandler(15 * 60),
});

export const webhookLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: true,
  skip: skipIfDisabled,
  handler: makeRateLimitHandler(60),
});
