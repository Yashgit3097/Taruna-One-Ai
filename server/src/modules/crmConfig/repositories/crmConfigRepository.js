import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import {
  contacts,
  leads,
  quotations,
  workspaceActivityTypes,
  workspaceCrmFields,
  workspaceCrmProfiles,
  workspaceLeadStages,
} from '../../../database/schema/index.js';

export const crmConfigRepository = {
  async findProfile(workspaceId, executor = db) {
    const [row] = await executor
      .select()
      .from(workspaceCrmProfiles)
      .where(eq(workspaceCrmProfiles.workspaceId, workspaceId))
      .limit(1);
    return row || null;
  },

  async upsertProfile(workspaceId, data, executor = db) {
    const existing = await this.findProfile(workspaceId, executor);
    if (!existing) {
      const [created] = await executor
        .insert(workspaceCrmProfiles)
        .values({ workspaceId, ...data })
        .returning();
      return created;
    }
    const [updated] = await executor
      .update(workspaceCrmProfiles)
      .set({
        ...data,
        configurationVersion: existing.configurationVersion + 1,
        updatedAt: new Date(),
      })
      .where(eq(workspaceCrmProfiles.workspaceId, workspaceId))
      .returning();
    return updated;
  },

  async listFields(workspaceId, { entityType = null, activeOnly = false } = {}, executor = db) {
    const conditions = [eq(workspaceCrmFields.workspaceId, workspaceId)];
    if (entityType) conditions.push(eq(workspaceCrmFields.entityType, entityType));
    if (activeOnly) conditions.push(eq(workspaceCrmFields.isActive, true));

    return executor
      .select()
      .from(workspaceCrmFields)
      .where(and(...conditions))
      .orderBy(asc(workspaceCrmFields.displayOrder), asc(workspaceCrmFields.createdAt));
  },

  async findFieldById(fieldId, workspaceId, executor = db) {
    const [row] = await executor
      .select()
      .from(workspaceCrmFields)
      .where(
        and(eq(workspaceCrmFields.id, fieldId), eq(workspaceCrmFields.workspaceId, workspaceId))
      )
      .limit(1);
    return row || null;
  },

  async findFieldByKey({ workspaceId, entityType, fieldKey }, executor = db) {
    const [row] = await executor
      .select()
      .from(workspaceCrmFields)
      .where(
        and(
          eq(workspaceCrmFields.workspaceId, workspaceId),
          eq(workspaceCrmFields.entityType, entityType),
          eq(workspaceCrmFields.fieldKey, fieldKey)
        )
      )
      .limit(1);
    return row || null;
  },

  async createField(data, executor = db) {
    const [created] = await executor.insert(workspaceCrmFields).values(data).returning();
    return created;
  },

  async updateField(fieldId, workspaceId, patch, executor = db) {
    const [updated] = await executor
      .update(workspaceCrmFields)
      .set({ ...patch, updatedAt: new Date() })
      .where(
        and(eq(workspaceCrmFields.id, fieldId), eq(workspaceCrmFields.workspaceId, workspaceId))
      )
      .returning();
    return updated || null;
  },

  async deleteField(fieldId, workspaceId, executor = db) {
    await executor
      .delete(workspaceCrmFields)
      .where(
        and(eq(workspaceCrmFields.id, fieldId), eq(workspaceCrmFields.workspaceId, workspaceId))
      );
  },

  async countRecordsUsingField({ workspaceId, entityType, fieldKey }, executor = db) {
    const table =
      entityType === 'LEAD' ? leads : entityType === 'QUOTATION' ? quotations : contacts;
    const [row] = await executor
      .select({ count: sql`count(*)::int` })
      .from(table)
      .where(
        and(
          eq(table.workspaceId, workspaceId),
          sql`${table.customFields} ? ${fieldKey}`
        )
      );
    return row?.count || 0;
  },

  async listLeadStages(workspaceId, { activeOnly = false } = {}, executor = db) {
    const conditions = [eq(workspaceLeadStages.workspaceId, workspaceId)];
    if (activeOnly) conditions.push(eq(workspaceLeadStages.isActive, true));
    return executor
      .select()
      .from(workspaceLeadStages)
      .where(and(...conditions))
      .orderBy(asc(workspaceLeadStages.displayOrder), asc(workspaceLeadStages.createdAt));
  },

  async findLeadStageById(stageId, workspaceId, executor = db) {
    const [row] = await executor
      .select()
      .from(workspaceLeadStages)
      .where(
        and(eq(workspaceLeadStages.id, stageId), eq(workspaceLeadStages.workspaceId, workspaceId))
      )
      .limit(1);
    return row || null;
  },

  async createLeadStage(data, executor = db) {
    const [created] = await executor.insert(workspaceLeadStages).values(data).returning();
    return created;
  },

  async updateLeadStage(stageId, workspaceId, patch, executor = db) {
    const [updated] = await executor
      .update(workspaceLeadStages)
      .set({ ...patch, updatedAt: new Date() })
      .where(
        and(eq(workspaceLeadStages.id, stageId), eq(workspaceLeadStages.workspaceId, workspaceId))
      )
      .returning();
    return updated || null;
  },

  async clearDefaultLeadStage(workspaceId, executor = db) {
    await executor
      .update(workspaceLeadStages)
      .set({ isDefault: false })
      .where(eq(workspaceLeadStages.workspaceId, workspaceId));
  },

  async deleteLeadStage(stageId, workspaceId, executor = db) {
    await executor
      .delete(workspaceLeadStages)
      .where(
        and(eq(workspaceLeadStages.id, stageId), eq(workspaceLeadStages.workspaceId, workspaceId))
      );
  },

  async listActivityTypes(workspaceId, { activeOnly = false } = {}, executor = db) {
    const conditions = [eq(workspaceActivityTypes.workspaceId, workspaceId)];
    if (activeOnly) conditions.push(eq(workspaceActivityTypes.isActive, true));
    return executor
      .select()
      .from(workspaceActivityTypes)
      .where(and(...conditions))
      .orderBy(asc(workspaceActivityTypes.displayOrder), asc(workspaceActivityTypes.createdAt));
  },

  async findActivityTypeById(activityTypeId, workspaceId, executor = db) {
    const [row] = await executor
      .select()
      .from(workspaceActivityTypes)
      .where(
        and(
          eq(workspaceActivityTypes.id, activityTypeId),
          eq(workspaceActivityTypes.workspaceId, workspaceId)
        )
      )
      .limit(1);
    return row || null;
  },

  async createActivityType(data, executor = db) {
    const [created] = await executor.insert(workspaceActivityTypes).values(data).returning();
    return created;
  },

  async updateActivityType(activityTypeId, workspaceId, patch, executor = db) {
    const [updated] = await executor
      .update(workspaceActivityTypes)
      .set({ ...patch, updatedAt: new Date() })
      .where(
        and(
          eq(workspaceActivityTypes.id, activityTypeId),
          eq(workspaceActivityTypes.workspaceId, workspaceId)
        )
      )
      .returning();
    return updated || null;
  },

  async deleteActivityType(activityTypeId, workspaceId, executor = db) {
    await executor
      .delete(workspaceActivityTypes)
      .where(
        and(
          eq(workspaceActivityTypes.id, activityTypeId),
          eq(workspaceActivityTypes.workspaceId, workspaceId)
        )
      );
  },
};
