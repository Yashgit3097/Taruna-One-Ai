import { inArray, sql } from 'drizzle-orm';
import { logger } from '../../../common/logger/logger.js';
import { db } from '../../../database/db.js';
import { notifications, tasks } from '../../../database/schema/index.js';

function buildReminderCopy(row) {
  const typeLabel = String(row.task_type || 'GENERAL').toLowerCase();
  if (row.task_type === 'MEETING') {
    return {
      title: `Meeting reminder: ${row.title}`,
      message: `Your scheduled meeting "${row.title}" has a reminder due now.`,
    };
  }
  if (row.task_type === 'CALL' || row.task_type === 'FOLLOW_UP') {
    return {
      title: `Follow-up reminder: ${row.title}`,
      message: `Your ${typeLabel} task "${row.title}" is due for follow-up.`,
    };
  }
  return {
    title: `Task reminder: ${row.title}`,
    message: `Reminder for task "${row.title}".`,
  };
}

/**
 * Processes due task reminders in a single atomic transaction using
 * `FOR UPDATE SKIP LOCKED` + `dedupe_key` uniqueness so multiple server instances
 * or restarts never generate duplicate notifications.
 */
export async function processDueReminders() {
  return db.transaction(async (tx) => {
    const res = await tx.execute(sql`
      SELECT id, workspace_id, title, task_type, assigned_to, created_by, reminder_at
      FROM tasks
      WHERE deleted_at IS NULL
        AND status NOT IN ('COMPLETED', 'CANCELLED')
        AND reminder_at IS NOT NULL
        AND reminder_at <= NOW()
        AND reminder_processed_at IS NULL
      ORDER BY reminder_at ASC
      FOR UPDATE SKIP LOCKED
      LIMIT 50
    `);

    const dueRows = res.rows || [];
    if (dueRows.length === 0) return 0;

    const notifValues = dueRows.map((row) => {
      const recipientUserId = row.assigned_to || row.created_by;
      const reminderIso = new Date(row.reminder_at).toISOString();
      const copy = buildReminderCopy(row);
      return {
        workspaceId: row.workspace_id,
        recipientUserId,
        type: 'TASK_REMINDER',
        title: copy.title,
        message: copy.message,
        entityType: 'TASK',
        entityId: row.id,
        dedupeKey: `task_reminder:${row.id}:${reminderIso}`,
      };
    });

    await tx
      .insert(notifications)
      .values(notifValues)
      .onConflictDoNothing({ target: notifications.dedupeKey });

    const processedIds = dueRows.map((r) => r.id);
    await tx
      .update(tasks)
      .set({ reminderProcessedAt: new Date() })
      .where(inArray(tasks.id, processedIds));

    return processedIds.length;
  });
}

export function startReminderScheduler(intervalMs = 30_000) {
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const count = await processDueReminders();
      if (count > 0) {
        logger.info('Processed due task reminders', { count });
      }
    } catch (err) {
      logger.error('Reminder scheduler tick failed', { message: err.message });
    } finally {
      running = false;
    }
  };

  tick();
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();

  return () => clearInterval(timer);
}
