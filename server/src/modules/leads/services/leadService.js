import { db } from '../../../database/db.js';
import { hasPermission, MEMBER_STATUS, PERMISSIONS } from '../../../common/auth/permissions.js';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../../common/errors/AppError.js';
import { contactRepository } from '../../contacts/repositories/contactRepository.js';
import { crmActivityRepository } from '../../crm/repositories/crmActivityRepository.js';
import { crmConfigRepository } from '../../crmConfig/repositories/crmConfigRepository.js';
import { crmConfigService } from '../../crmConfig/services/crmConfigService.js';
import { customFieldValidationService } from '../../crmConfig/services/customFieldValidationService.js';
import { taskRepository } from '../../tasks/repositories/taskRepository.js';
import { automationEngineService } from '../../automation/services/automationEngineService.js';
import { assertWorkspaceAccess } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { workspaceRepository } from '../../workspaces/repositories/workspaceRepository.js';
import { toLeadDto } from '../mappers/leadMapper.js';
import { leadRepository } from '../repositories/leadRepository.js';

function cleanOptional(value) {
  if (value === undefined) return undefined;
  const trimmed = String(value || '').trim();
  return trimmed ? trimmed : null;
}

async function validateWorkspaceAssignee(workspaceId, assignedTo, actorUserId, actorRole) {
  if (!assignedTo) return null;

  if (assignedTo !== actorUserId && !hasPermission(actorRole, PERMISSIONS.LEADS_ASSIGN)) {
    throw new ForbiddenError('You do not have permission to assign leads to other members');
  }

  const member = await workspaceRepository.findMemberByUserId(workspaceId, assignedTo);
  if (!member || member.status !== MEMBER_STATUS.ACTIVE) {
    throw new BadRequestError(
      'Assigned employee must be an active member of this workspace',
      undefined,
      'INVALID_ASSIGNEE'
    );
  }
  return assignedTo;
}

async function validateWorkspaceContact(workspaceId, contactId) {
  if (!contactId) return null;
  const contact = await contactRepository.findByIdRaw(contactId);
  if (!contact || contact.workspaceId !== workspaceId) {
    throw new BadRequestError(
      'Selected contact does not belong to this workspace',
      undefined,
      'INVALID_CONTACT'
    );
  }
  return contactId;
}

async function validateLeadStage(workspaceId, status) {
  const cfg = await crmConfigService.getWorkspaceConfig(workspaceId);
  const activeStageKeys = new Set(
    (cfg.leadStages || []).filter((s) => s.isActive !== false).map((s) => s.stageKey)
  );
  if (!activeStageKeys.has(status)) {
    throw new BadRequestError(`Invalid lead stage "${status}" for this workspace`, undefined, 'INVALID_LEAD_STAGE');
  }
  return status;
}

export const leadService = {
  async createLead({ workspaceId, actorUser, actorRole, payload }) {
    const [assigneeId, contactId, fieldDefs, validatedStatus] = await Promise.all([
      validateWorkspaceAssignee(workspaceId, payload.assignedTo, actorUser.id, actorRole),
      validateWorkspaceContact(workspaceId, payload.contactId),
      crmConfigRepository.listFields(workspaceId, { entityType: 'LEAD' }),
      validateLeadStage(workspaceId, payload.status),
    ]);

    const customFields = customFieldValidationService.validateAndMerge({
      fieldDefinitions: fieldDefs,
      incomingValues: payload.customFields || {},
      mode: 'create',
    });

    const created = await db.transaction(async (tx) => {
      const lead = await leadRepository.create(
        {
          workspaceId,
          title: payload.title.trim(),
          contactId,
          companyName: cleanOptional(payload.companyName) ?? null,
          email: payload.email ? payload.email.trim().toLowerCase() : null,
          phone: cleanOptional(payload.phone) ?? null,
          source: payload.source,
          status: validatedStatus,
          estimatedValue: String(payload.estimatedValue ?? 0),
          priority: payload.priority,
          assignedTo: assigneeId,
          expectedClosingDate: payload.expectedClosingDate
            ? new Date(payload.expectedClosingDate)
            : null,
          description: cleanOptional(payload.description) ?? null,
          customFields,
          createdBy: actorUser.id,
        },
        tx
      );

      await crmActivityRepository.create(
        {
          workspaceId,
          entityType: 'LEAD',
          entityId: lead.id,
          actionType: 'CREATED',
          actorUserId: actorUser.id,
          summary: `Created lead "${lead.title}" in stage ${lead.status}`,
          metadata: { status: lead.status, priority: lead.priority },
        },
        tx
      );

      return lead;
    });

    const full = await leadRepository.findByIdWithRelations(created.id);
    await automationEngineService
      .dispatchTrigger({
        workspaceId,
        triggerType: 'LEAD_CREATED',
        triggerEventId: `lead_created:${created.id}`,
        entityType: 'LEAD',
        entityId: created.id,
        context: {
          entityTitle: created.title,
          ownerUserId: created.assignedTo || actorUser.id,
          contactId: created.contactId,
          stage: created.status,
          suggestedTitle: `First follow-up: ${created.title}`,
        },
      })
      .catch(() => {});
    return toLeadDto(full.lead, full.assignee, full.contact);
  },

  async listLeads({ workspaceId, query }) {
    const result = await leadRepository.list({
      workspaceId,
      ...query,
    });
    return {
      items: result.items.map((r) => toLeadDto(r.lead, r.assignee, r.contact)),
      pagination: result.pagination,
    };
  },

  async getLead({ leadId, actorUser, headerWorkspaceId }) {
    const record = await leadRepository.findByIdWithRelations(leadId);
    if (!record) {
      throw new NotFoundError('Lead not found');
    }

    await assertWorkspaceAccess({
      workspaceId: record.lead.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.LEADS_READ,
      headerWorkspaceId,
    });

    const [relatedTasks, activities] = await Promise.all([
      taskRepository.listByRelatedEntity(record.lead.workspaceId, { leadId }),
      crmActivityRepository.listForEntity({
        workspaceId: record.lead.workspaceId,
        entityType: 'LEAD',
        entityId: leadId,
      }),
    ]);

    return {
      lead: toLeadDto(record.lead, record.assignee, record.contact),
      relatedTasks: relatedTasks.map((t) => ({
        id: t.task.id,
        title: t.task.title,
        taskType: t.task.taskType,
        status: t.task.status,
        priority: t.task.priority,
        dueAt: t.task.dueAt,
        completedAt: t.task.completedAt,
        completionNote: t.task.completionNote,
        assignee: t.assignee,
      })),
      activities,
    };
  },

  async updateLead({ leadId, actorUser, headerWorkspaceId, payload }) {
    const existing = await leadRepository.findByIdRaw(leadId);
    if (!existing) {
      throw new NotFoundError('Lead not found');
    }

    const access = await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.LEADS_UPDATE,
      headerWorkspaceId,
    });

    const patch = {};
    if (payload.title !== undefined) patch.title = payload.title.trim();
    if (payload.companyName !== undefined) patch.companyName = cleanOptional(payload.companyName);
    if (payload.email !== undefined) {
      patch.email = payload.email ? payload.email.trim().toLowerCase() : null;
    }
    if (payload.phone !== undefined) patch.phone = cleanOptional(payload.phone);
    if (payload.source !== undefined) patch.source = payload.source;
    if (payload.estimatedValue !== undefined) {
      patch.estimatedValue = String(payload.estimatedValue);
    }
    if (payload.priority !== undefined) patch.priority = payload.priority;
    if (payload.expectedClosingDate !== undefined) {
      patch.expectedClosingDate = payload.expectedClosingDate
        ? new Date(payload.expectedClosingDate)
        : null;
    }
    if (payload.description !== undefined) patch.description = cleanOptional(payload.description);
    if (payload.customFields !== undefined) {
      const fieldDefs = await crmConfigRepository.listFields(existing.workspaceId, {
        entityType: 'LEAD',
      });
      patch.customFields = customFieldValidationService.validateAndMerge({
        fieldDefinitions: fieldDefs,
        incomingValues: payload.customFields,
        existingValues: existing.customFields || {},
        mode: 'update',
      });
    }

    if (payload.contactId !== undefined) {
      patch.contactId = await validateWorkspaceContact(existing.workspaceId, payload.contactId);
    }

    if (payload.assignedTo !== undefined && payload.assignedTo !== existing.assignedTo) {
      patch.assignedTo = await validateWorkspaceAssignee(
        existing.workspaceId,
        payload.assignedTo,
        actorUser.id,
        access.membership.role
      );
    }

    let statusChanged = false;
    if (payload.status !== undefined && payload.status !== existing.status) {
      if (!hasPermission(access.membership.role, PERMISSIONS.LEADS_CHANGE_STATUS)) {
        throw new ForbiddenError('You do not have permission to change lead stage');
      }
      await validateLeadStage(existing.workspaceId, payload.status);
      patch.status = payload.status;
      statusChanged = true;
    }

    await db.transaction(async (tx) => {
      await leadRepository.update(leadId, existing.workspaceId, patch, tx);

      if (statusChanged) {
        await crmActivityRepository.create(
          {
            workspaceId: existing.workspaceId,
            entityType: 'LEAD',
            entityId: leadId,
            actionType: 'STATUS_CHANGED',
            actorUserId: actorUser.id,
            summary: `Changed stage from ${existing.status} to ${patch.status}`,
            metadata: { from: existing.status, to: patch.status },
          },
          tx
        );
      } else {
        await crmActivityRepository.create(
          {
            workspaceId: existing.workspaceId,
            entityType: 'LEAD',
            entityId: leadId,
            actionType: 'UPDATED',
            actorUserId: actorUser.id,
            summary: 'Updated lead details',
          },
          tx
        );
      }
    });

    const updated = await leadRepository.findByIdWithRelations(leadId);
    if (statusChanged) {
      await automationEngineService
        .dispatchTrigger({
          workspaceId: existing.workspaceId,
          triggerType: 'LEAD_STAGE_CHANGED',
          triggerEventId: `lead_stage:${leadId}:${patch.status}:${Date.now()}`,
          entityType: 'LEAD',
          entityId: leadId,
          context: {
            entityTitle: existing.title,
            ownerUserId: updated.lead.assignedTo || actorUser.id,
            contactId: existing.contactId,
            stage: patch.status,
            suggestedTitle: `Follow up (${patch.status}): ${existing.title}`,
          },
        })
        .catch(() => {});
    }
    return toLeadDto(updated.lead, updated.assignee, updated.contact);
  },

  async updateLeadStatus({ leadId, actorUser, headerWorkspaceId, status }) {
    const existing = await leadRepository.findByIdRaw(leadId);
    if (!existing) {
      throw new NotFoundError('Lead not found');
    }

    await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.LEADS_CHANGE_STATUS,
      headerWorkspaceId,
    });

    await validateLeadStage(existing.workspaceId, status);

    if (existing.status !== status) {
      await db.transaction(async (tx) => {
        await leadRepository.update(leadId, existing.workspaceId, { status }, tx);
        await crmActivityRepository.create(
          {
            workspaceId: existing.workspaceId,
            entityType: 'LEAD',
            entityId: leadId,
            actionType: 'STATUS_CHANGED',
            actorUserId: actorUser.id,
            summary: `Moved lead from ${existing.status} to ${status}`,
            metadata: { from: existing.status, to: status },
          },
          tx
        );
      });
    }

    const updated = await leadRepository.findByIdWithRelations(leadId);
    if (existing.status !== status) {
      await automationEngineService
        .dispatchTrigger({
          workspaceId: existing.workspaceId,
          triggerType: 'LEAD_STAGE_CHANGED',
          triggerEventId: `lead_stage:${leadId}:${status}:${Date.now()}`,
          entityType: 'LEAD',
          entityId: leadId,
          context: {
            entityTitle: existing.title,
            ownerUserId: updated.lead.assignedTo || actorUser.id,
            contactId: existing.contactId,
            stage: status,
            suggestedTitle: `Follow up (${status}): ${existing.title}`,
          },
        })
        .catch(() => {});
    }
    return toLeadDto(updated.lead, updated.assignee, updated.contact);
  },

  async addNote({ leadId, actorUser, headerWorkspaceId, note }) {
    const existing = await leadRepository.findByIdRaw(leadId);
    if (!existing) {
      throw new NotFoundError('Lead not found');
    }

    await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.LEADS_UPDATE,
      headerWorkspaceId,
    });

    return crmActivityRepository.create({
      workspaceId: existing.workspaceId,
      entityType: 'LEAD',
      entityId: leadId,
      actionType: 'NOTE',
      actorUserId: actorUser.id,
      summary: note.trim(),
    });
  },

  async deleteLead({ leadId, actorUser, headerWorkspaceId }) {
    const existing = await leadRepository.findByIdRaw(leadId);
    if (!existing) {
      throw new NotFoundError('Lead not found');
    }

    await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.LEADS_DELETE,
      headerWorkspaceId,
    });

    await leadRepository.softDelete(leadId, existing.workspaceId);
  },
};
