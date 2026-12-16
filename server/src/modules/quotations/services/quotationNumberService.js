import { sql } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { quotationCounters } from '../../../database/schema/index.js';

export const quotationNumberService = {
  /**
   * Generates a concurrency-safe, year-based quotation number (`QUO-YYYY-0001`)
   * using an atomic PostgreSQL UPSERT counter inside the caller's transaction.
   * Deleted quotations never release or reuse their numbers.
   */
  async generateNextNumber(workspaceId, { issueDate = new Date(), prefix = 'QUO' } = {}, executor = db) {
    const year = new Date(issueDate).getUTCFullYear();

    const [row] = await executor
      .insert(quotationCounters)
      .values({
        workspaceId,
        year,
        lastNumber: 1,
      })
      .onConflictDoUpdate({
        target: [quotationCounters.workspaceId, quotationCounters.year],
        set: {
          lastNumber: sql`${quotationCounters.lastNumber} + 1`,
          updatedAt: new Date(),
        },
      })
      .returning({ lastNumber: quotationCounters.lastNumber });

    const seq = String(row.lastNumber).padStart(4, '0');
    return `${prefix}-${year}-${seq}`;
  },
};
