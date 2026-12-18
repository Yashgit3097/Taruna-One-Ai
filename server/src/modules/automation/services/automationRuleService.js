import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import {
  automationExecutions,
  workspaceAutomationRules,
} from '../../../database/schema/index.js';
import { BadRequestError, NotFoundError } from '../../../common/errors/AppError.js';
import { BUILT_IN_AUTOMATION_TEMPLATES } from '../constants/automationDefaults.js';
import { BUILT_IN_WORKFLOW_TEMPLATES } from '../constants/workflowSchema.js';
import { workflowValidationService } from './workflowValidationService.js';

export const automationRuleService = {
  listTemplates() {
    return BUILT_IN_AUTOMATION_TEMPLATES;
  },

  listWorkflowTemplates() {
    return BUILT_IN_WORKFLOW_TEMPLATES;
  },

  async getRule({ workspaceId, ruleId }) {
    const [rule] = await db
      .select()
      .from(workspaceAutomationRules)
      .where(
        and(
          eq(workspaceAutomationRules.id, ruleId),
          eq(workspaceAutomationRules.workspaceId, workspaceId)
        )
      )
      .limit(1);
    if (!rule) throw new NotFoundError('Automation workflow not found');
    return rule;
  },

  async listRules(workspaceId) {
    return db
      .select()
      .from(workspaceAutomationRules)
      .where(eq(workspaceAutomationRules.workspaceId, workspaceId))
      .orderBy(desc(workspaceAutomationRules.createdAt));
  },

  async createRule({ workspaceId, actorUser, payload }) {
    const workflowStatus = payload.workflowStatus || (payload.workflowDefinition ? 'DRAFT' : 'ACTIVE');
    if (payload.workflowDefinition && workflowStatus === 'ACTIVE') {
      const check = await workflowValidationService.validateWorkflow({
        workspaceId,
        definition: payload.workflowDefinition,
      });
      if (!check.valid) {
        throw new BadRequestError(check.errors.join(' '), { errors: check.errors }, 'INVALID_WORKFLOW');
      }
    }

    const triggerFromDef = payload.workflowDefinition?.nodes?.find((n) => n.kind === 'TRIGGER')?.subtype;
    const [created] = await db
      .insert(workspaceAutomationRules)
      .values({
        workspaceId,
        templateKey: payload.templateKey || null,
        name: payload.name.trim(),
        description: payload.description ? payload.description.trim() : null,
        triggerType: triggerFromDef || payload.triggerType,
        conditions: payload.conditions || {},
        actions: payload.actions || [],
        configuration: payload.configuration || {},
        workflowStatus,
        version: 1,
        workflowDefinition: payload.workflowDefinition || null,
        publishedAt: workflowStatus === 'ACTIVE' ? new Date() : null,
        isActive: workflowStatus === 'ACTIVE' ? (payload.isActive ?? true) : false,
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
    if (payload.workflowDefinition !== undefined) {
      patch.workflowDefinition = payload.workflowDefinition;
      const trig = payload.workflowDefinition?.nodes?.find((n) => n.kind === 'TRIGGER')?.subtype;
      if (trig) patch.triggerType = trig;
      if (existing.workflowStatus === 'ACTIVE') {
        const check = await workflowValidationService.validateWorkflow({
          workspaceId,
          definition: payload.workflowDefinition,
        });
        if (!check.valid) {
          throw new BadRequestError(check.errors.join(' '), { errors: check.errors }, 'INVALID_WORKFLOW');
        }
        patch.version = (existing.version || 1) + 1;
        patch.publishedAt = new Date();
      }
    }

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

  async publishWorkflow({ workspaceId, ruleId, actorUser }) {
    const existing = await this.getRule({ workspaceId, ruleId });
    if (existing.workflowStatus === 'ARCHIVED') {
      throw new BadRequestError('Archived workflows cannot be published. Duplicate it instead.');
    }
    if (existing.workflowDefinition) {
      const check = await workflowValidationService.validateWorkflow({
        workspaceId,
        definition: existing.workflowDefinition,
      });
      if (!check.valid) {
        throw new BadRequestError(check.errors.join(' '), { errors: check.errors }, 'INVALID_WORKFLOW');
      }
    }
    const nextVersion = existing.publishedAt ? (existing.version || 1) + 1 : existing.version || 1;
    const [updated] = await db
      .update(workspaceAutomationRules)
      .set({
        workflowStatus: 'ACTIVE',
        isActive: true,
        version: nextVersion,
        publishedAt: new Date(),
        updatedBy: actorUser.id,
        updatedAt: new Date(),
      })
      .where(and(eq(workspaceAutomationRules.id, ruleId), eq(workspaceAutomationRules.workspaceId, workspaceId)))
      .returning();
    return updated;
  },

  async setWorkflowStatus({ workspaceId, ruleId, actorUser, status }) {
    await this.getRule({ workspaceId, ruleId });
    const [updated] = await db
      .update(workspaceAutomationRules)
      .set({
        workflowStatus: status,
        isActive: status === 'ACTIVE',
        updatedBy: actorUser.id,
        updatedAt: new Date(),
      })
      .where(and(eq(workspaceAutomationRules.id, ruleId), eq(workspaceAutomationRules.workspaceId, workspaceId)))
      .returning();
    return updated;
  },

  async duplicateWorkflow({ workspaceId, ruleId, actorUser }) {
    const existing = await this.getRule({ workspaceId, ruleId });
    const [copy] = await db
      .insert(workspaceAutomationRules)
      .values({
        workspaceId,
        templateKey: existing.templateKey,
        name: `${existing.name} (Copy)`.slice(0, 150),
        description: existing.description,
        triggerType: existing.triggerType,
        conditions: existing.conditions,
        actions: existing.actions,
        configuration: existing.configuration,
        workflowStatus: 'DRAFT',
        version: 1,
        workflowDefinition: existing.workflowDefinition,
        isActive: false,
        createdBy: actorUser.id,
        updatedBy: actorUser.id,
      })
      .returning();
    return copy;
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
