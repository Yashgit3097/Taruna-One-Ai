import bcrypt from 'bcryptjs';
import { env } from '../../../config/env.js';
import { db } from '../../../database/db.js';
import { generateRandomToken, hashToken, normalizeEmail } from '../../../common/auth/crypto.js';
import { devMailAdapter } from '../../../common/auth/mailAdapter.js';
import {
  BadRequestError,
  ConflictError,
  UnauthorizedError,
} from '../../../common/errors/AppError.js';
import { toPublicUser } from '../../users/mappers/userMapper.js';
import { userRepository } from '../../users/repositories/userRepository.js';
import { passwordResetRepository } from '../repositories/passwordResetRepository.js';
import { sessionRepository } from '../repositories/sessionRepository.js';

const BCRYPT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

function buildSessionExpiry() {
  return new Date(Date.now() + env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export const authService = {
  async register({ name, email, password, phone, ipAddress, userAgent }) {
    const normalizedEmail = normalizeEmail(email);
    const existing = await userRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_ALREADY_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const rawSessionToken = generateRandomToken(32);
    const sessionTokenHash = hashToken(rawSessionToken);

    const user = await db.transaction(async (tx) => {
      const createdUser = await userRepository.create(
        {
          name: name.trim(),
          email: normalizedEmail,
          passwordHash,
          phone: phone ? phone.trim() : null,
        },
        tx
      );

      await sessionRepository.create(
        {
          userId: createdUser.id,
          tokenHash: sessionTokenHash,
          expiresAt: buildSessionExpiry(),
          ipAddress,
          userAgent,
        },
        tx
      );

      return createdUser;
    });

    return {
      user: toPublicUser(user),
      sessionToken: rawSessionToken,
    };
  },

  async login({ email, password, ipAddress, userAgent }) {
    const normalizedEmail = normalizeEmail(email);
    const user = await userRepository.findByEmail(normalizedEmail);

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const rawSessionToken = generateRandomToken(32);
    const sessionTokenHash = hashToken(rawSessionToken);

    await sessionRepository.create({
      userId: user.id,
      tokenHash: sessionTokenHash,
      expiresAt: buildSessionExpiry(),
      ipAddress,
      userAgent,
    });

    return {
      user: toPublicUser(user),
      sessionToken: rawSessionToken,
    };
  },

  async logout(sessionId) {
    if (sessionId) {
      await sessionRepository.revokeById(sessionId);
    }
  },

  async forgotPassword({ email }) {
    const normalizedEmail = normalizeEmail(email);
    const user = await userRepository.findByEmail(normalizedEmail);

    if (user && user.status === 'ACTIVE') {
      const rawToken = generateRandomToken(32);
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

      await db.transaction(async (tx) => {
        await passwordResetRepository.invalidateAllForUser(user.id, tx);
        await passwordResetRepository.create(
          {
            userId: user.id,
            tokenHash,
            expiresAt,
          },
          tx
        );
      });

      const resetUrl = `${env.APP_BASE_URL}/reset-password?token=${rawToken}`;
      await devMailAdapter.sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
      });
    }

    return {
      message: 'If an account exists with that email, a password reset link has been sent.',
    };
  },

  async resetPassword({ token, password }) {
    const tokenHash = hashToken(token);
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    await db.transaction(async (tx) => {
      const resetRecord = await passwordResetRepository.findValidByTokenHash(tokenHash, tx);
      if (!resetRecord) {
        throw new BadRequestError(
          'This password reset link is invalid or has expired',
          undefined,
          'INVALID_RESET_TOKEN'
        );
      }

      const marked = await passwordResetRepository.markUsed(resetRecord.id, tx);
      if (!marked) {
        throw new BadRequestError(
          'This password reset link has already been used',
          undefined,
          'INVALID_RESET_TOKEN'
        );
      }

      await userRepository.updatePassword(resetRecord.userId, passwordHash, tx);
      await sessionRepository.revokeAllForUser(resetRecord.userId, tx);
    });

    return {
      message: 'Your password has been reset. Please log in with your new password.',
    };
  },
};
