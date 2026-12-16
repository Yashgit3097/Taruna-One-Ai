import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { aiPendingActions } from '../../../database/schema/index.js';

export const aiPendingActionRepository = {
  async create(data, executor = db) {
    const [created] = await executor.insert(aiPendingActions).values(data).returning();
    return created;
  },

  async findOwned({ actionId, workspaceId, userId }, executor = db) {
    const [row] = await executor
      .select()
      .from(aiPendingActions)
      .where(
        and(
          eq(aiPendingActions.id, actionId),
          eq(aiPendingActions.workspaceId, workspaceId),
          eq(aiPendingActions.userId, userId)
        )
      )
      .limit(1);
    return row || null;
  },

  async listForConversation(conversationId, executor = db) {
    return executor
      .select()
      .from(aiPendingActions)
      .where(eq(aiPendingActions.conversationId, conversationId))
      .orderBy(desc(aiPendingActions.createdAt));
  },

  async cancelPendingByType({ conversationId, userId, actionType }, executor = db) {
    await executor
      .update(aiPendingActions)
      .set({ status: 'CANCELLED', updatedAt: new Date() })
      .where(
        and(
          eq(aiPendingActions.conversationId, conversationId),
          eq(aiPendingActions.userId, userId),
          eq(aiPendingActions.actionType, actionType),
          eq(aiPendingActions.status, 'PENDING')
        )
      );
  },

  async markCancelled({ actionId, workspaceId, userId }, executor = db) {
    const [updated] = await executor
      .update(aiPendingActions)
      .set({ status: 'CANCELLED', updatedAt: new Date() })
      .where(
        and(
          eq(aiPendingActions.id, actionId),
          eq(aiPendingActions.workspaceId, workspaceId),
          eq(aiPendingActions.userId, userId),
          eq(aiPendingActions.status, 'PENDING')
        )
      )
      .returning();
    return updated || null;
  },

  async markExpired(actionId, executor = db) {
    await executor
      .update(aiPendingActions)
      .set({ status: 'EXPIRED', updatedAt: new Date() })
      .where(and(eq(aiPendingActions.id, actionId), eq(aiPendingActions.status, 'PENDING')));
  },

  async claimForExecution({ actionId, workspaceId, userId }, executor = db) {
    const [claimed] = await executor
      .update(aiPendingActions)
      .set({ status: 'EXECUTING', updatedAt: new Date() })
      .where(
        and(
          eq(aiPendingActions.id, actionId),
          eq(aiPendingActions.workspaceId, workspaceId),
          eq(aiPendingActions.userId, userId),
          eq(aiPendingActions.status, 'PENDING')
        )
      )
      .returning();
    return claimed || null;
  },

  async markExecuted({ actionId, resultData }, executor = db) {
    const [updated] = await executor
      .update(aiPendingActions)
      .set({
        status: 'EXECUTED',
        resultData,
        executedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(aiPendingActions.id, actionId))
      .returning();
    return updated || null;
  },

  async markFailed({ actionId, errorMessage }, executor = db) {
    const [updated] = await executor
      .update(aiPendingActions)
      .set({
        status: 'FAILED',
        errorMessage,
        updatedAt: new Date(),
      })
      .where(eq(aiPendingActions.id, actionId))
      .returning();
    return updated || null;
  },
};
