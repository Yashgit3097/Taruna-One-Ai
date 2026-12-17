import { eq, sql } from 'drizzle-orm';
import { logger } from '../../../common/logger/logger.js';
import { db } from '../../../database/db.js';
import { quotations } from '../../../database/schema/index.js';
import { quotationActivityRepository } from '../repositories/quotationActivityRepository.js';
import { quotationLifecycleRepository } from '../repositories/quotationLifecycleRepository.js';
import { quotationLifecycleService } from './quotationLifecycleService.js';

/**
 * Finds expirable quotations (SENT, VIEWED, NEGOTIATION) and marks any whose
 * validUntil date has passed in their workspace's local timezone as EXPIRED.
 */
export async function processExpiredQuotations(now = new Date()) {
  return db.transaction(async (tx) => {
    const res = await tx.execute(sql`
      SELECT q.id, q.workspace_id, q.quotation_number, q.status, q.valid_until, q.created_by, w.timezone
      FROM quotations q
      INNER JOIN workspaces w ON w.id = q.workspace_id
      WHERE q.deleted_at IS NULL
        AND q.status IN ('SENT', 'VIEWED', 'NEGOTIATION')
        AND q.expired_at IS NULL
        AND q.valid_until <= NOW() + INTERVAL '1 day'
      ORDER BY q.valid_until ASC
      FOR UPDATE OF q SKIP LOCKED
      LIMIT 50
    `);

    const candidates = res.rows || [];
    let expiredCount = 0;

    for (const row of candidates) {
      if (!quotationLifecycleService.isExpiredByTimezone(row.valid_until, row.timezone, now)) {
        continue;
      }

      await tx
        .update(quotations)
        .set({ status: 'EXPIRED', expiredAt: now, updatedAt: now })
        .where(eq(quotations.id, row.id));

      await quotationLifecycleRepository.revokeAllActiveLinksForQuotation(
        { workspaceId: row.workspace_id, quotationId: row.id },
        tx
      );

      await quotationActivityRepository.create(
        {
          workspaceId: row.workspace_id,
          quotationId: row.id,
          performedBy: row.created_by,
          activityType: 'EXPIRED',
          description: `Quotation ${row.quotation_number} expired`,
          metadata: { validUntil: row.valid_until, timezone: row.timezone },
        },
        tx
      );

      expiredCount += 1;
    }

    return expiredCount;
  });
}

export function startQuotationExpiryScheduler(intervalMs = 60_000) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const count = await processExpiredQuotations();
      if (count > 0) {
        logger.info('Processed expired quotations', { count });
      }
    } catch (err) {
      logger.error('Quotation expiry scheduler error', { message: err.message });
    } finally {
      running = false;
    }
  };

  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}
