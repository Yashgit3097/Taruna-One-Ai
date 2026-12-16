import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { quotationActivities, quotationVersions, users } from '../../../database/schema/index.js';

export const quotationActivityRepository = {
  async create(
    { workspaceId, quotationId, performedBy, activityType, description, metadata = null },
    executor = db
  ) {
    const [created] = await executor
      .insert(quotationActivities)
      .values({
        workspaceId,
        quotationId,
        performedBy,
        activityType,
        description,
        metadata,
      })
      .returning();
    return created;
  },

  async listForQuotation({ workspaceId, quotationId, page = 1, limit = 50 }, executor = db) {
    const whereClause = and(
      eq(quotationActivities.workspaceId, workspaceId),
      eq(quotationActivities.quotationId, quotationId)
    );
    const offset = (page - 1) * limit;

    const [countRow] = await executor
      .select({ count: sql`count(*)::int` })
      .from(quotationActivities)
      .where(whereClause);

    const rows = await executor
      .select({
        activity: quotationActivities,
        actor: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
      })
      .from(quotationActivities)
      .innerJoin(users, eq(quotationActivities.performedBy, users.id))
      .where(whereClause)
      .orderBy(desc(quotationActivities.createdAt))
      .limit(limit)
      .offset(offset);

    const total = countRow?.count || 0;
    return {
      items: rows.map((r) => ({ ...r.activity, actor: r.actor })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  },

  async createVersion(
    { workspaceId, quotationId, versionNumber, snapshot, changeSummary, createdBy },
    executor = db
  ) {
    const [created] = await executor
      .insert(quotationVersions)
      .values({
        workspaceId,
        quotationId,
        versionNumber,
        snapshot,
        changeSummary,
        createdBy,
      })
      .returning();
    return created;
  },

  async listVersions({ workspaceId, quotationId }, executor = db) {
    const rows = await executor
      .select({
        version: quotationVersions,
        creator: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
      })
      .from(quotationVersions)
      .innerJoin(users, eq(quotationVersions.createdBy, users.id))
      .where(
        and(
          eq(quotationVersions.workspaceId, workspaceId),
          eq(quotationVersions.quotationId, quotationId)
        )
      )
      .orderBy(desc(quotationVersions.versionNumber));

    return rows.map((r) => ({ ...r.version, creator: r.creator }));
  },
};
