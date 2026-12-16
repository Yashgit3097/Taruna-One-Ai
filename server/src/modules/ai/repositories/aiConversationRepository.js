import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { aiConversations } from '../../../database/schema/index.js';

export const aiConversationRepository = {
  async create({ workspaceId, userId, title = 'New Conversation' }, executor = db) {
    const [created] = await executor
      .insert(aiConversations)
      .values({ workspaceId, userId, title })
      .returning();
    return created;
  },

  async listForUser({ workspaceId, userId, limit = 50 }, executor = db) {
    return executor
      .select()
      .from(aiConversations)
      .where(
        and(
          eq(aiConversations.workspaceId, workspaceId),
          eq(aiConversations.userId, userId),
          isNull(aiConversations.deletedAt)
        )
      )
      .orderBy(desc(aiConversations.updatedAt))
      .limit(limit);
  },

  async findOwned({ conversationId, workspaceId, userId }, executor = db) {
    const [row] = await executor
      .select()
      .from(aiConversations)
      .where(
        and(
          eq(aiConversations.id, conversationId),
          eq(aiConversations.workspaceId, workspaceId),
          eq(aiConversations.userId, userId),
          isNull(aiConversations.deletedAt)
        )
      )
      .limit(1);
    return row || null;
  },

  async rename({ conversationId, workspaceId, userId, title }, executor = db) {
    const [updated] = await executor
      .update(aiConversations)
      .set({ title, updatedAt: new Date() })
      .where(
        and(
          eq(aiConversations.id, conversationId),
          eq(aiConversations.workspaceId, workspaceId),
          eq(aiConversations.userId, userId),
          isNull(aiConversations.deletedAt)
        )
      )
      .returning();
    return updated || null;
  },

  async touch(conversationId, executor = db) {
    await executor
      .update(aiConversations)
      .set({ updatedAt: new Date() })
      .where(eq(aiConversations.id, conversationId));
  },

  async softDelete({ conversationId, workspaceId, userId }, executor = db) {
    const [deleted] = await executor
      .update(aiConversations)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(aiConversations.id, conversationId),
          eq(aiConversations.workspaceId, workspaceId),
          eq(aiConversations.userId, userId),
          isNull(aiConversations.deletedAt)
        )
      )
      .returning();
    return deleted || null;
  },
};
