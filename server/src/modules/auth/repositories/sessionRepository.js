import { and, eq, gt, isNull } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { sessions, users } from '../../../database/schema/index.js';

export const sessionRepository = {
  async create({ userId, tokenHash, expiresAt, ipAddress = null, userAgent = null }, executor = db) {
    const [created] = await executor
      .insert(sessions)
      .values({
        userId,
        tokenHash,
        expiresAt,
        ipAddress,
        userAgent,
      })
      .returning();
    return created;
  },

  async findActiveByTokenHash(tokenHash, executor = db) {
    const now = new Date();
    const [row] = await executor
      .select({
        session: sessions,
        user: users,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(
        and(
          eq(sessions.tokenHash, tokenHash),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, now),
          eq(users.status, 'ACTIVE')
        )
      )
      .limit(1);

    return row || null;
  },

  async revokeById(sessionId, executor = db) {
    await executor
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.id, sessionId), isNull(sessions.revokedAt)));
  },

  async revokeAllForUser(userId, executor = db) {
    await executor
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
  },
};
