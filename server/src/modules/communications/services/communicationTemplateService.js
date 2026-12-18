import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { communicationTemplates } from '../../../database/schema/index.js';
import { NotFoundError } from '../../../common/errors/AppError.js';

export const communicationTemplateService = {
  async list(workspaceId, channelType = '') {
    const conds = [eq(communicationTemplates.workspaceId, workspaceId)];
    if (channelType) conds.push(eq(communicationTemplates.channelType, channelType));
    return db
      .select()
      .from(communicationTemplates)
      .where(and(...conds))
      .orderBy(desc(communicationTemplates.updatedAt));
  },

  async create({ workspaceId, actorUser, payload }) {
    const [created] = await db
      .insert(communicationTemplates)
      .values({
        workspaceId,
        name: payload.name.trim(),
        channelType: payload.channelType,
        subject: payload.subject ? payload.subject.trim() : null,
        body: payload.body.trim(),
        whatsappTemplateName: payload.whatsappTemplateName || null,
        variables: payload.variables || [],
        isActive: payload.isActive ?? true,
        createdBy: actorUser.id,
        updatedBy: actorUser.id,
      })
      .returning();
    return created;
  },

  async update({ workspaceId, templateId, actorUser, payload }) {
    const [existing] = await db
      .select()
      .from(communicationTemplates)
      .where(
        and(
          eq(communicationTemplates.id, templateId),
          eq(communicationTemplates.workspaceId, workspaceId)
        )
      )
      .limit(1);
    if (!existing) throw new NotFoundError('Communication template not found');

    const patch = { updatedBy: actorUser.id, updatedAt: new Date() };
    if (payload.name !== undefined) patch.name = payload.name.trim();
    if (payload.subject !== undefined) patch.subject = payload.subject;
    if (payload.body !== undefined) patch.body = payload.body.trim();
    if (payload.whatsappTemplateName !== undefined) {
      patch.whatsappTemplateName = payload.whatsappTemplateName;
    }
    if (payload.variables !== undefined) patch.variables = payload.variables;
    if (payload.isActive !== undefined) patch.isActive = payload.isActive;

    const [updated] = await db
      .update(communicationTemplates)
      .set(patch)
      .where(eq(communicationTemplates.id, templateId))
      .returning();
    return updated;
  },

  async remove({ workspaceId, templateId }) {
    const [deleted] = await db
      .delete(communicationTemplates)
      .where(
        and(
          eq(communicationTemplates.id, templateId),
          eq(communicationTemplates.workspaceId, workspaceId)
        )
      )
      .returning();
    if (!deleted) throw new NotFoundError('Communication template not found');
  },
};
