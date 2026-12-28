export class AppError extends Error {
  constructor(code, statusCode = 500, details = [], message = null) {
    const msg = message || (typeof details === 'string' ? details : code);
    super(msg);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = Array.isArray(details) ? details : [];
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}
