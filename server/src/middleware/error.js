import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let isOperational = Boolean(err.isOperational);
  let code = isOperational ? err.code || 'INTERNAL_ERROR' : 'INTERNAL_SERVER_ERROR';
  let message = isOperational ? err.message : 'An unexpected error occurred';
  let details = isOperational && Array.isArray(err.details) ? err.details : [];

  if (err?.name === 'CastError') {
    statusCode = 400;
    isOperational = true;
    code = 'INVALID_ID';
    message = 'Invalid identifier format';
    details = [];
  } else if (err?.name === 'ValidationError') {
    statusCode = 400;
    isOperational = true;
    code = 'VALIDATION_ERROR';
    message = 'Invalid input';
    details = Object.values(err.errors || {}).map((e) => ({
      path: e.path || '',
      message: e.message || 'Invalid value',
    }));
  } else if (err?.code === 11000) {
    const conflictFields = Object.keys(err.keyPattern || {});
    const logMethod = req.log ? req.log.warn.bind(req.log) : logger.warn.bind(logger);
    logMethod({ reqId: req.id, conflictFields }, 'MongoDB duplicate key conflict');

    statusCode = 409;
    isOperational = true;
    code = 'CONFLICT';
    message = conflictFields.includes('email')
      ? 'An account with this email already exists'
      : 'Resource already exists';
    details = [];
  } else if (err?.type === 'entity.parse.failed') {
    statusCode = 400;
    isOperational = true;
    code = 'INVALID_JSON';
    message = 'Malformed JSON payload';
    details = [];
  } else if (err?.type === 'entity.too.large') {
    statusCode = 413;
    isOperational = true;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request payload exceeds 100kb limit';
    details = [];
  }

  if (req.registrationStage) {
    const logMethod = req.log ? req.log.error.bind(req.log) : logger.error.bind(logger);
    logMethod(
      {
        event: 'registration',
        stage: `${req.registrationStage}_failed`,
        reqId: req.id,
        statusCode,
        errorName: err?.name,
        errorCode: err?.code,
        stack: err?.stack?.split('\n').slice(1).join('\n'),
      },
      'Registration failed',
    );
  }

  if (statusCode >= 500) {
    const logMethod = req.log ? req.log.error.bind(req.log) : logger.error.bind(logger);
    const error = req.registrationStage
      ? {
          name: err?.name,
          code: err?.code,
          stack: err?.stack?.split('\n').slice(1).join('\n'),
        }
      : { message: err.message, stack: err.stack };
    logMethod({ err: error, reqId: req.id }, 'Unhandled error');
  }

  if (res.headersSent) {
    if (req.registrationStage) {
      (req.log ?? logger).error(
        { event: 'registration', stage: 'response_already_started', reqId: req.id },
        'Registration error occurred after response headers were sent',
      );
    }
    return next(err);
  }

  const response = {
    success: false,
    error: {
      code,
      message,
      details,
    },
  };

  if (env.NODE_ENV !== 'production' && !isOperational && err.stack) {
    response.error.stack = err.stack;
  }

  if (err?.retryAfter) {
    res.setHeader('Retry-After', String(err.retryAfter));
  }

  res.status(statusCode).json(response);
}
