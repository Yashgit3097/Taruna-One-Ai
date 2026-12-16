import { asc, eq } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { quotationItems } from '../../../database/schema/index.js';

export const quotationItemRepository = {
  async replaceForQuotation({ workspaceId, quotationId, items }, executor = db) {
    await executor.delete(quotationItems).where(eq(quotationItems.quotationId, quotationId));
    if (!items || items.length === 0) return [];
    return executor
      .insert(quotationItems)
      .values(
        items.map((item, idx) => ({
          ...item,
          workspaceId,
          quotationId,
          sortOrder: item.sortOrder ?? idx,
        }))
      )
      .returning();
  },

  async listForQuotation(quotationId, executor = db) {
    return executor
      .select()
      .from(quotationItems)
      .where(eq(quotationItems.quotationId, quotationId))
      .orderBy(asc(quotationItems.sortOrder), asc(quotationItems.createdAt));
  },
};
