import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import {
  automationExecutions,
  workspaceAutomationRules,
} from '../../../database/schema/index.js';
import { NotFoundError } from '../../../common/errors/AppError.js';
import { BUILT_IN_AUTOMATION_TEMPLATES } from '../constants/automationDefaults.js';

export const automationRuleService = {
  listTemplates() {
    return BUILT_IN_AUTOMATION_TEMPLATES;
  },

  async listRules(workspaceId) {
    return db
      .select()
      .from(workspaceAutomationRules)
      .where(eq(workspaceAutomationRules.workspaceId, workspaceId))
      .orderBy(desc(workspaceAutomationRules.createdAt));
  },

  async createRule({ workspaceId, actorUser, payload }) {
    const [created] = await db
      .insert(workspaceAutomationRules)
      .values({
        workspaceId,
        templateKey: payload.templateKey || null,
        name: payload.name.trim(),
        description: payload.description ? payload.description.trim() : null,
        triggerType: payload.triggerType,
        conditions: payload.conditions || {},
        actions: payload.actions || [],
        configuration: payload.configuration || {},
        isActive: payload.isActive ?? true,
        createdBy: actorUser.id,
        updatedBy: actorUser.id,
      })
      .returning();
    return created;
  },

  async updateRule({ workspaceId, ruleId, actorUser, payload }) {
    const [existing] = await db
      .select()
      .from(workspaceAutomationRules)
      .where(
        and(
          eq(workspaceAutomationRules.id, ruleId),
          eq(workspaceAutomationRules.workspaceId, workspaceId)
        )
      )
      .limit(1);

    if (!existing) {
      throw new NotFoundError('Automation rule not found');
    }

    const patch = {
      updatedBy: actorUser.id,
      updatedAt: new Date(),
    };
    if (payload.name !== undefined) patch.name = payload.name.trim();
    if (payload.description !== undefined) patch.description = payload.description;
    if (payload.triggerType !== undefined) patch.triggerType = payload.triggerType;
    if (payload.conditions !== undefined) patch.conditions = payload.conditions;
    if (payload.actions !== undefined) patch.actions = payload.actions;
    if (payload.configuration !== undefined) patch.configuration = payload.configuration;
    if (payload.isActive !== undefined) patch.isActive = payload.isActive;

    const [updated] = await db
      .update(workspaceAutomationRules)
      .set(patch)
      .where(
        and(
          eq(workspaceAutomationRules.id, ruleId),
          eq(workspaceAutomationRules.workspaceId, workspaceId)
        )
      )
      .returning();
    return updated;
  },

  async deleteRule({ workspaceId, ruleId }) {
    const [deleted] = await db
      .delete(workspaceAutomationRules)
      .where(
        and(
          eq(workspaceAutomationRules.id, ruleId),
          eq(workspaceAutomationRules.workspaceId, workspaceId)
        )
      )
      .returning();

    if (!deleted) {
      throw new NotFoundError('Automation rule not found');
    }
  },

  async listExecutions({ workspaceId, ruleId, limit = 30 }) {
    return db
      .select()
      .from(automationExecutions)
      .where(
        and(
          eq(automationExecutions.workspaceId, workspaceId),
          eq(automationExecutions.ruleId, ruleId)
        )
      )
      .orderBy(desc(automationExecutions.executedAt))
      .limit(Math.min(100, Math.max(1, Number(limit) || 30)));
  },
};
