import { and, eq, sql } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { aiUsage } from '../../../database/schema/index.js';

export const aiUsageRepository = {
  async record(
    {
      workspaceId,
      userId,
      conversationId = null,
      provider = 'gemini',
      model,
      inputTokens = null,
      outputTokens = null,
      totalTokens = null,
      requestStatus,
    },
    executor = db
  ) {
    const [created] = await executor
      .insert(aiUsage)
      .values({
        workspaceId,
        userId,
        conversationId,
        provider,
        model,
        inputTokens,
        outputTokens,
        totalTokens,
        requestStatus,
      })
      .returning();
    return created;
  },

  async summarize({ workspaceId, userId = null }, executor = db) {
    const conditions = [eq(aiUsage.workspaceId, workspaceId)];
    if (userId) conditions.push(eq(aiUsage.userId, userId));

    const [row] = await executor
      .select({
        totalRequests: sql`count(*)::int`,
        failedRequests: sql`count(*) FILTER (WHERE ${aiUsage.requestStatus} != 'SUCCESS')::int`,
        inputTokens: sql`coalesce(sum(${aiUsage.inputTokens}), 0)::int`,
        outputTokens: sql`coalesce(sum(${aiUsage.outputTokens}), 0)::int`,
        totalTokens: sql`coalesce(sum(${aiUsage.totalTokens}), 0)::int`,
      })
      .from(aiUsage)
      .where(and(...conditions));

    return (
      row || {
        totalRequests: 0,
        failedRequests: 0,
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
      }
    );
  },
};
