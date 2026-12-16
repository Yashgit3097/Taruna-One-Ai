import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { notifications } from '../../../database/schema/index.js';

export const notificationRepository = {
  async listForRecipient({ workspaceId, recipientUserId, unreadOnly = false, page = 1, limit = 25 }, executor = db) {
    const conditions = [
      eq(notifications.workspaceId, workspaceId),
      eq(notifications.recipientUserId, recipientUserId),
    ];
    if (unreadOnly) {
      conditions.push(isNull(notifications.readAt));
    }

    const whereClause = and(...conditions);
    const offset = (page - 1) * limit;

    const [countRow] = await executor
      .select({ count: sql`count(*)::int` })
      .from(notifications)
      .where(whereClause);

    const rows = await executor
      .select()
      .from(notifications)
      .where(whereClause)
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset);

    const total = countRow?.count || 0;
    return {
      items: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  async getUnreadCount({ workspaceId, recipientUserId }, executor = db) {
    const [row] = await executor
      .select({ count: sql`count(*)::int` })
      .from(notifications)
      .where(
        and(
          eq(notifications.workspaceId, workspaceId),
          eq(notifications.recipientUserId, recipientUserId),
          isNull(notifications.readAt)
        )
      );
    return row?.count || 0;
  },

  async markAsRead({ notificationId, workspaceId, recipientUserId }, executor = db) {
    const [updated] = await executor
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.id, notificationId),
          eq(notifications.workspaceId, workspaceId),
          eq(notifications.recipientUserId, recipientUserId)
        )
      )
      .returning();
    return updated || null;
  },

  async markAllAsRead({ workspaceId, recipientUserId }, executor = db) {
    await executor
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.workspaceId, workspaceId),
          eq(notifications.recipientUserId, recipientUserId),
          isNull(notifications.readAt)
        )
      );
  },
};
