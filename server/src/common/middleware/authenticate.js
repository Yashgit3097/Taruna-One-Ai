import { env } from '../../config/env.js';
import { sessionRepository } from '../../modules/auth/repositories/sessionRepository.js';
import { hashToken } from '../auth/crypto.js';
import { UnauthorizedError } from '../errors/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const rawToken = req.cookies?.[env.SESSION_COOKIE_NAME];
  if (!rawToken) {
    throw new UnauthorizedError('Authentication required');
  }

  const tokenHash = hashToken(rawToken);
  const record = await sessionRepository.findActiveByTokenHash(tokenHash);
  if (!record) {
    throw new UnauthorizedError('Session is invalid or has expired');
  }

  req.auth = {
    user: record.user,
    sessionId: record.session.id,
  };
  next();
});
