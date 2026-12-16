import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { quotationTemplates } from '../../../database/schema/index.js';

export const quotationTemplateRepository = {
  async create(data, executor = db) {
    const [created] = await executor.insert(quotationTemplates).values(data).returning();
    return created;
  },

  async listForWorkspace(workspaceId, executor = db) {
    return executor
      .select()
      .from(quotationTemplates)
      .where(eq(quotationTemplates.workspaceId, workspaceId))
      .orderBy(desc(quotationTemplates.isDefault), desc(quotationTemplates.createdAt));
  },

  async findById(templateId, workspaceId, executor = db) {
    const [row] = await executor
      .select()
      .from(quotationTemplates)
      .where(
        and(
          eq(quotationTemplates.id, templateId),
          eq(quotationTemplates.workspaceId, workspaceId)
        )
      )
      .limit(1);
    return row || null;
  },

  async clearDefaultForWorkspace(workspaceId, executor = db) {
    await executor
      .update(quotationTemplates)
      .set({ isDefault: false, updatedAt: new Date() })
      .where(
        and(eq(quotationTemplates.workspaceId, workspaceId), eq(quotationTemplates.isDefault, true))
      );
  },

  async update(templateId, workspaceId, patch, executor = db) {
    const [updated] = await executor
      .update(quotationTemplates)
      .set({ ...patch, updatedAt: new Date() })
      .where(
        and(
          eq(quotationTemplates.id, templateId),
          eq(quotationTemplates.workspaceId, workspaceId)
        )
      )
      .returning();
    return updated || null;
  },

  async remove(templateId, workspaceId, executor = db) {
    const [deleted] = await executor
      .delete(quotationTemplates)
      .where(
        and(
          eq(quotationTemplates.id, templateId),
          eq(quotationTemplates.workspaceId, workspaceId)
        )
      )
      .returning();
    return deleted || null;
  },
};
