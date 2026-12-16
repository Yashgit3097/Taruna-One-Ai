import { asc, desc, eq } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { aiMessages } from '../../../database/schema/index.js';

export const aiMessageRepository = {
  async create(
    { conversationId, workspaceId, userId, role, content, toolName = null, toolCallId = null, metadata = null },
    executor = db
  ) {
    const [created] = await executor
      .insert(aiMessages)
      .values({
        conversationId,
        workspaceId,
        userId,
        role,
        content,
        toolName,
        toolCallId,
        metadata,
      })
      .returning();
    return created;
  },

  async listForConversation(conversationId, limit = 100, executor = db) {
    return executor
      .select()
      .from(aiMessages)
      .where(eq(aiMessages.conversationId, conversationId))
      .orderBy(asc(aiMessages.createdAt))
      .limit(limit);
  },

  async listRecentForContext(conversationId, limit = 14, executor = db) {
    const rows = await executor
      .select()
      .from(aiMessages)
      .where(eq(aiMessages.conversationId, conversationId))
      .orderBy(desc(aiMessages.createdAt))
      .limit(limit);
    return rows.reverse();
  },
};
