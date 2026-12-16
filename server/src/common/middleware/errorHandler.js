import { ZodError } from 'zod';
import { env } from '../../config/env.js';
import { logger } from '../logger/logger.js';

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const fieldErrors = {};
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_root';
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: fieldErrors,
      },
    });
  }

  if (err?.message?.includes('not allowed by CORS')) {
    return res.status(403).json({
      success: false,
      error: {
        code: 'CORS_FORBIDDEN',
        message: 'Origin not allowed',
      },
    });
  }

  const statusCode = err.isOperational && err.statusCode ? err.statusCode : 500;
  const code = err.isOperational && err.code ? err.code : 'INTERNAL_ERROR';
  const message =
    statusCode >= 500 && env.isProd
      ? 'An unexpected error occurred'
      : err.message || 'An unexpected error occurred';

  if (statusCode >= 500) {
    logger.error('Unhandled server error', {
      method: req.method,
      path: req.originalUrl,
      statusCode,
      message: err.message,
      stack: env.isProd ? undefined : err.stack,
    });
  }

  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(err.details ? { details: err.details } : {}),
    },
  });
}
