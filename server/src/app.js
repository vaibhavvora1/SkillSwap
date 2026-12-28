import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import mongoose from 'mongoose';
import { corsMiddleware } from './config/cors.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { requestId } from './middleware/requestId.js';
import { globalLimiter } from './middleware/rateLimit.js';
import { csrfGuard } from './middleware/csrf.js';
import { noStore } from './middleware/noStore.js';
import { errorHandler } from './middleware/error.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { chatRoutes } from './modules/chat/chat.routes.js';
import { exchangeRequestRoutes } from './modules/exchangeRequests/exchangeRequest.routes.js';
import { matchingRoutes } from './modules/matching/matching.routes.js';
import { notificationRoutes } from './modules/notifications/notification.routes.js';
import { publicRoutes } from './modules/public/public.routes.js';
import { reportRoutes } from './modules/reports/report.routes.js';
import { sessionRoutes } from './modules/sessions/session.routes.js';
import { skillRoutes } from './modules/skills/skill.routes.js';
import { supportRoutes } from './modules/support/support.routes.js';
import { profileRoutes, userRoutes } from './modules/users/user.routes.js';
import { walletRoutes } from './modules/wallet/wallet.routes.js';
import { creditRoutes, paymentRoutes, paymentWebhookRoutes } from './modules/payments/payment.routes.js';
import { AppError } from './utils/AppError.js';

const app = express();

// 1. Proxy & hardening
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(requestId);

// 2. CORS + OPTIONS preflight handling
app.use(corsMiddleware);
app.options('/{*splat}', corsMiddleware);

const isProd = env.NODE_ENV === 'production';

// 3. Security headers (Helmet: HSTS & upgrade-insecure-requests only in production)
app.use(
  helmet({
    hsts: isProd ? { maxAge: 31536000, includeSubDomains: true } : false,
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'", 'https://checkout.razorpay.com'],
        'style-src': ["'self'", 'https://fonts.googleapis.com', "'unsafe-inline'"],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'img-src': ["'self'", 'data:', 'https:'],
        'connect-src': ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com', ...env.ALLOWED_ORIGINS],
        'frame-src': ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
        'frame-ancestors': ["'none'"],
        'upgrade-insecure-requests': isProd ? [] : null,
      },
    },
  }),
);

// 4. Compression & request logging
app.use(compression());
app.use(
  pinoHttp({
    logger,
    genReqId: (req) => req.id,
    autoLogging: env.NODE_ENV !== 'test',
  }),
);

// 5. Registration lifecycle logging runs before parsing and CSRF checks.
app.use((req, res, next) => {
  if (req.method === 'POST' && req.path === '/api/auth/register') {
    const requestLog = req.log ?? logger;
    req.registrationStage = 'request_received';
    requestLog.info({ event: 'registration', stage: req.registrationStage }, 'Registration stage');

    res.once('finish', () => {
      requestLog.info(
        {
          event: 'registration',
          stage: res.statusCode < 400 ? 'response_sent' : 'response_failed',
          statusCode: res.statusCode,
        },
        'Registration response finished',
      );
    });
    res.once('close', () => {
      if (!res.writableFinished) {
        requestLog.warn(
          { event: 'registration', stage: 'response_interrupted' },
          'Registration response interrupted',
        );
      }
    });
  }
  next();
});

// Razorpay signs the exact request bytes, so mount this route before express.json and CSRF parsing.
app.use('/api/payments/webhook', noStore, paymentWebhookRoutes);

// 6. Request body parsers, cookies & rate limiting
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(globalLimiter);

// 7. CSRF protection (Origin + X-CSRF-Token)
app.use(csrfGuard);

// 8. Health & readiness endpoints (root)
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.get('/ready', (_req, res) => {
  const isConnected = mongoose.connection.readyState === 1;
  res.status(isConnected ? 200 : 503).json({
    status: isConnected ? 'ready' : 'unavailable',
    db: isConnected,
  });
});

// 9. API routes
const apiRouter = express.Router();
apiRouter.use('/auth', noStore, authRoutes);
apiRouter.use('/users', noStore, userRoutes);
apiRouter.use('/profiles', noStore, profileRoutes);
apiRouter.use('/wallet', noStore, walletRoutes);
apiRouter.use('/payments', noStore, paymentRoutes);
apiRouter.use('/credits', noStore, creditRoutes);
apiRouter.use('/sessions', noStore, sessionRoutes);
apiRouter.use('/exchange-requests', noStore, exchangeRequestRoutes);
apiRouter.use('/skills', noStore, skillRoutes);
apiRouter.use('/matches', noStore, matchingRoutes);
apiRouter.use('/support', noStore, supportRoutes);
apiRouter.use('/conversations', noStore, chatRoutes);
apiRouter.use('/notifications', noStore, notificationRoutes);
apiRouter.use('/reports', noStore, reportRoutes);
apiRouter.use('/admin', noStore, adminRoutes);
apiRouter.use('/public', publicRoutes);
app.use('/api', apiRouter);

// 10. 404 handler
app.use((_req, _res, next) => {
  next(new AppError('NOT_FOUND', 404, [], 'Resource not found'));
});

// 11. Centralized error handler
app.use(errorHandler);

export { app, apiRouter };
