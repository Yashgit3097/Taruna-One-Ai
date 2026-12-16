import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { crmActivities, users } from '../../../database/schema/index.js';

export const crmActivityRepository = {
  async create(
    { workspaceId, entityType, entityId, actionType, actorUserId, summary, metadata = null },
    executor = db
  ) {
    const [created] = await executor
      .insert(crmActivities)
      .values({
        workspaceId,
        entityType,
        entityId,
        actionType,
        actorUserId,
        summary,
        metadata,
      })
      .returning();
    return created;
  },

  async listForEntity({ workspaceId, entityType, entityId }, executor = db) {
    const rows = await executor
      .select({
        activity: crmActivities,
        actor: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
      })
      .from(crmActivities)
      .innerJoin(users, eq(crmActivities.actorUserId, users.id))
      .where(
        and(
          eq(crmActivities.workspaceId, workspaceId),
          eq(crmActivities.entityType, entityType),
          eq(crmActivities.entityId, entityId)
        )
      )
      .orderBy(desc(crmActivities.createdAt));

    return rows.map((r) => ({
      id: r.activity.id,
      entityType: r.activity.entityType,
      entityId: r.activity.entityId,
      actionType: r.activity.actionType,
      summary: r.activity.summary,
      metadata: r.activity.metadata,
      createdAt: r.activity.createdAt,
      actor: r.actor,
    }));
  },
};
