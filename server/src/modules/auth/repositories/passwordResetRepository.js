import { and, eq, gt, isNull } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { passwordResetTokens } from '../../../database/schema/index.js';

export const passwordResetRepository = {
  async create({ userId, tokenHash, expiresAt }, executor = db) {
    const [created] = await executor
      .insert(passwordResetTokens)
      .values({
        userId,
        tokenHash,
        expiresAt,
      })
      .returning();
    return created;
  },

  async invalidateAllForUser(userId, executor = db) {
    await executor
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(passwordResetTokens.userId, userId), isNull(passwordResetTokens.usedAt)));
  },

  async findValidByTokenHash(tokenHash, executor = db) {
    const now = new Date();
    const [token] = await executor
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, now)
        )
      )
      .limit(1);
    return token || null;
  },

  async markUsed(tokenId, executor = db) {
    const [updated] = await executor
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(passwordResetTokens.id, tokenId), isNull(passwordResetTokens.usedAt)))
      .returning();
    return updated || null;
  },
};
