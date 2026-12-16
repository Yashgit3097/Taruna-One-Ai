import { rateLimit } from 'express-rate-limit';
import { env } from '../../config/env.js';

export function createAuthRateLimiter({ max = 20, windowMs = 15 * 60 * 1000 } = {}) {
  return rateLimit({
    windowMs,
    max: env.isTest ? max : max,
    standardHeaders: true,
    legacyHeaders: false,
    handler(_req, res) {
      res.status(429).json({
        success: false,
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many authentication attempts. Please try again later.',
        },
      });
    },
  });
}

export const loginRateLimiter = createAuthRateLimiter({ max: 15, windowMs: 15 * 60 * 1000 });
export const passwordResetRateLimiter = createAuthRateLimiter({ max: 10, windowMs: 15 * 60 * 1000 });
export const registerRateLimiter = createAuthRateLimiter({ max: 15, windowMs: 15 * 60 * 1000 });
