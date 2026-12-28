import pino from 'pino';

export function createLogger(destination) {
  return pino(
    {
      level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers.cookie',
          'req.headers["x-csrf-token"]',
          'req.headers["x-razorpay-signature"]',
          'req.remoteAddress',
          'req.remotePort',
          'res.headers["set-cookie"]',
          'req.body.password',
          'req.body.currentPassword',
          'req.body.newPassword',
          'req.body.token',
          '*.password',
          '*.currentPassword',
          '*.newPassword',
          '*.passwordHash',
          '*.token',
          '*.refreshToken',
          '*.accessToken',
          '*.csrfToken',
          '*.csrfSecret',
          '*.secret',
          '*.hash',
          '*.*.password',
          '*.*.currentPassword',
          '*.*.newPassword',
          '*.*.passwordHash',
          '*.*.token',
          '*.*.refreshToken',
          '*.*.accessToken',
          '*.*.csrfToken',
          '*.*.csrfSecret',
          '*.*.secret',
          '*.*.hash',
          '*.verifyTokenHash',
          '*.resetTokenHash',
          '*.ACCESS_TOKEN_SECRET',
          '*.CSRF_SECRET',
        ],
        censor: '[REDACTED]',
      },
    },
    destination,
  );
}

export const logger = createLogger();
