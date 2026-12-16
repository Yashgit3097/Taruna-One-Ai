import { db } from '../../../database/db.js';
import { hasPermission, MEMBER_STATUS, PERMISSIONS, ROLES } from '../../../common/auth/permissions.js';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../../common/errors/AppError.js';
import { contactRepository } from '../../contacts/repositories/contactRepository.js';
import { crmActivityRepository } from '../../crm/repositories/crmActivityRepository.js';
import { leadRepository } from '../../leads/repositories/leadRepository.js';
import { assertWorkspaceAccess } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { workspaceRepository } from '../../workspaces/repositories/workspaceRepository.js';
import { toTaskDto } from '../mappers/taskMapper.js';
import { taskRepository } from '../repositories/taskRepository.js';

function cleanOptional(value) {
  if (value === undefined) return undefined;
  const trimmed = String(value || '').trim();
  return trimmed ? trimmed : null;
}

function parseDateOrNull(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    throw new BadRequestError('Invalid date/time value');
  }
  return d;
}

function validateSchedule(dueAt, reminderAt) {
  if (reminderAt && dueAt && reminderAt.getTime() > dueAt.getTime()) {
    throw new BadRequestError(
      'Reminder time cannot be after the task due date/time',
      undefined,
      'INVALID_SCHEDULE'
    );
  }
}

function assertMemberTaskOwnership(task, actorUserId, actorRole) {
  if (actorRole === ROLES.MEMBER) {
    const isOwnerOrAssignee = task.createdBy === actorUserId || task.assignedTo === actorUserId;
    if (!isOwnerOrAssignee) {
      throw new ForbiddenError('Members can only modify tasks assigned to or created by them');
    }
  }
}

async function validateAssignee(workspaceId, assignedTo, actorUserId, actorRole) {
  if (!assignedTo) return null;
  if (assignedTo !== actorUserId && !hasPermission(actorRole, PERMISSIONS.TASKS_ASSIGN)) {
    throw new ForbiddenError('You do not have permission to assign tasks to other employees');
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

async function validateRelatedEntities(workspaceId, { relatedEntityType, relatedContactId, relatedLeadId }) {
  if (relatedEntityType === 'CONTACT') {
    if (!relatedContactId) {
      throw new BadRequestError('Please select a contact', undefined, 'INVALID_RELATED_ENTITY');
    }
    const contact = await contactRepository.findByIdRaw(relatedContactId);
    if (!contact || contact.workspaceId !== workspaceId) {
      throw new BadRequestError(
        'Selected contact does not belong to this workspace',
        undefined,
        'INVALID_CONTACT'
      );
    }
    return { relatedEntityType: 'CONTACT', relatedContactId, relatedLeadId: null };
  }

  if (relatedEntityType === 'LEAD') {
    if (!relatedLeadId) {
      throw new BadRequestError('Please select a lead', undefined, 'INVALID_RELATED_ENTITY');
    }
    const lead = await leadRepository.findByIdRaw(relatedLeadId);
    if (!lead || lead.workspaceId !== workspaceId) {
      throw new BadRequestError(
        'Selected lead does not belong to this workspace',
        undefined,
        'INVALID_LEAD'
      );
    }
    return { relatedEntityType: 'LEAD', relatedContactId: null, relatedLeadId };
  }

  // Fallback: if caller passed relatedContactId or relatedLeadId without setting relatedEntityType
  if (relatedContactId) {
    const contact = await contactRepository.findByIdRaw(relatedContactId);
    if (!contact || contact.workspaceId !== workspaceId) {
      throw new BadRequestError(
        'Selected contact does not belong to this workspace',
        undefined,
        'INVALID_CONTACT'
      );
    }
    return { relatedEntityType: 'CONTACT', relatedContactId, relatedLeadId: null };
  }

  if (relatedLeadId) {
    const lead = await leadRepository.findByIdRaw(relatedLeadId);
    if (!lead || lead.workspaceId !== workspaceId) {
      throw new BadRequestError(
        'Selected lead does not belong to this workspace',
        undefined,
        'INVALID_LEAD'
      );
    }
    return { relatedEntityType: 'LEAD', relatedContactId: null, relatedLeadId };
  }

  return { relatedEntityType: 'NONE', relatedContactId: null, relatedLeadId: null };
}

async function recordRelatedCrmActivity(tx, { workspaceId, task, actorUserId, actionType, summary }) {
  await crmActivityRepository.create(
    {
      workspaceId,
      entityType: 'TASK',
      entityId: task.id,
      actionType,
      actorUserId,
      summary,
    },
    tx
  );

  if (task.relatedContactId) {
    await crmActivityRepository.create(
      {
        workspaceId,
        entityType: 'CONTACT',
        entityId: task.relatedContactId,
        actionType,
        actorUserId,
        summary,
        metadata: { taskId: task.id },
      },
      tx
    );
  } else if (task.relatedLeadId) {
    await crmActivityRepository.create(
      {
        workspaceId,
        entityType: 'LEAD',
        entityId: task.relatedLeadId,
        actionType,
        actorUserId,
        summary,
        metadata: { taskId: task.id },
      },
      tx
    );
  }
}

export const taskService = {
  async createTask({ workspaceId, actorUser, actorRole, payload }) {
    const dueAt = parseDateOrNull(payload.dueAt);
    const reminderAt = parseDateOrNull(payload.reminderAt);
    validateSchedule(dueAt, reminderAt);

    const [assigneeId, related] = await Promise.all([
      validateAssignee(workspaceId, payload.assignedTo, actorUser.id, actorRole),
      validateRelatedEntities(workspaceId, payload),
    ]);

    const created = await db.transaction(async (tx) => {
      const task = await taskRepository.create(
        {
          workspaceId,
          title: payload.title.trim(),
          description: cleanOptional(payload.description) ?? null,
          taskType: payload.taskType,
          status: payload.status,
          priority: payload.priority,
          assignedTo: assigneeId,
          createdBy: actorUser.id,
          ...related,
          dueAt,
          reminderAt,
          reminderProcessedAt: null,
          completedAt: payload.status === 'COMPLETED' ? new Date() : null,
          completedBy: payload.status === 'COMPLETED' ? actorUser.id : null,
          cancelledAt: payload.status === 'CANCELLED' ? new Date() : null,
        },
        tx
      );

      await recordRelatedCrmActivity(tx, {
        workspaceId,
        task,
        actorUserId: actorUser.id,
        actionType: 'CREATED',
        summary: `Scheduled ${task.taskType.toLowerCase()} task: "${task.title}"`,
      });

      if (payload.note && payload.note.trim()) {
        await crmActivityRepository.create(
          {
            workspaceId,
            entityType: 'TASK',
            entityId: task.id,
            actionType: 'NOTE',
            actorUserId: actorUser.id,
            summary: payload.note.trim(),
          },
          tx
        );
      }

      return task;
    });

    const full = await taskRepository.findByIdWithRelations(created.id);
    return toTaskDto(full.task, full.assignee, full.creator, full.contact, full.lead);
  },

  async listTasks({ workspaceId, actorUser, query }) {
    const [result, summary] = await Promise.all([
      taskRepository.list({ workspaceId, ...query }),
      query.includeSummary === 'true'
        ? taskRepository.getDashboardSummary(workspaceId, actorUser.id)
        : Promise.resolve(null),
    ]);

    return {
      items: result.items.map((r) => toTaskDto(r.task, r.assignee, r.creator, r.contact, r.lead)),
      pagination: result.pagination,
      ...(summary ? { summary } : {}),
    };
  },

  async getTask({ taskId, actorUser, headerWorkspaceId }) {
    const record = await taskRepository.findByIdWithRelations(taskId);
    if (!record) {
      throw new NotFoundError('Task not found');
    }

    await assertWorkspaceAccess({
      workspaceId: record.task.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.TASKS_READ,
      headerWorkspaceId,
    });

    const activities = await crmActivityRepository.listForEntity({
      workspaceId: record.task.workspaceId,
      entityType: 'TASK',
      entityId: taskId,
    });

    return {
      task: toTaskDto(record.task, record.assignee, record.creator, record.contact, record.lead),
      activities,
    };
  },

  async updateTask({ taskId, actorUser, headerWorkspaceId, payload }) {
    const existing = await taskRepository.findByIdRaw(taskId);
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    const access = await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.TASKS_UPDATE,
      headerWorkspaceId,
    });

    assertMemberTaskOwnership(existing, actorUser.id, access.membership.role);

    const patch = {};
    if (payload.title !== undefined) patch.title = payload.title.trim();
    if (payload.description !== undefined) patch.description = cleanOptional(payload.description);
    if (payload.taskType !== undefined) patch.taskType = payload.taskType;
    if (payload.priority !== undefined) patch.priority = payload.priority;

    if (payload.assignedTo !== undefined && payload.assignedTo !== existing.assignedTo) {
      patch.assignedTo = await validateAssignee(
        existing.workspaceId,
        payload.assignedTo,
        actorUser.id,
        access.membership.role
      );
    }

    if (
      payload.relatedEntityType !== undefined ||
      payload.relatedContactId !== undefined ||
      payload.relatedLeadId !== undefined
    ) {
      const related = await validateRelatedEntities(existing.workspaceId, {
        relatedEntityType: payload.relatedEntityType ?? existing.relatedEntityType,
        relatedContactId:
          payload.relatedContactId !== undefined
            ? payload.relatedContactId
            : existing.relatedContactId,
        relatedLeadId:
          payload.relatedLeadId !== undefined ? payload.relatedLeadId : existing.relatedLeadId,
      });
      Object.assign(patch, related);
    }

    const nextDueAt = payload.dueAt !== undefined ? parseDateOrNull(payload.dueAt) : existing.dueAt;
    const nextReminderAt =
      payload.reminderAt !== undefined ? parseDateOrNull(payload.reminderAt) : existing.reminderAt;
    validateSchedule(nextDueAt, nextReminderAt);

    if (payload.dueAt !== undefined) patch.dueAt = nextDueAt;
    if (payload.reminderAt !== undefined) {
      patch.reminderAt = nextReminderAt;
      patch.reminderProcessedAt = null;
    }

    if (payload.status !== undefined && payload.status !== existing.status) {
      patch.status = payload.status;
      if (payload.status === 'COMPLETED') {
        patch.completedAt = new Date();
        patch.completedBy = actorUser.id;
        patch.cancelledAt = null;
      } else if (payload.status === 'CANCELLED') {
        patch.cancelledAt = new Date();
        patch.completedAt = null;
      } else {
        patch.completedAt = null;
        patch.cancelledAt = null;
      }
    }

    await db.transaction(async (tx) => {
      await taskRepository.update(taskId, existing.workspaceId, patch, tx);
      await crmActivityRepository.create(
        {
          workspaceId: existing.workspaceId,
          entityType: 'TASK',
          entityId: taskId,
          actionType: 'UPDATED',
          actorUserId: actorUser.id,
          summary: 'Updated task details',
        },
        tx
      );
    });

    const updated = await taskRepository.findByIdWithRelations(taskId);
    return toTaskDto(updated.task, updated.assignee, updated.creator, updated.contact, updated.lead);
  },

  async updateStatus({ taskId, actorUser, headerWorkspaceId, status, completionNote }) {
    const existing = await taskRepository.findByIdRaw(taskId);
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    const access = await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.TASKS_CHANGE_STATUS,
      headerWorkspaceId,
    });

    assertMemberTaskOwnership(existing, actorUser.id, access.membership.role);

    const patch = { status };
    if (status === 'COMPLETED') {
      patch.completedAt = new Date();
      patch.completedBy = actorUser.id;
      patch.cancelledAt = null;
      if (completionNote !== undefined) {
        patch.completionNote = cleanOptional(completionNote);
      }
    } else if (status === 'CANCELLED') {
      patch.cancelledAt = new Date();
      patch.completedAt = null;
    } else {
      patch.completedAt = null;
      patch.cancelledAt = null;
    }

    await db.transaction(async (tx) => {
      await taskRepository.update(taskId, existing.workspaceId, patch, tx);
      if (existing.status !== status) {
        const noteSuffix =
          status === 'COMPLETED' && patch.completionNote ? ` — ${patch.completionNote}` : '';
        await recordRelatedCrmActivity(tx, {
          workspaceId: existing.workspaceId,
          task: existing,
          actorUserId: actorUser.id,
          actionType: 'STATUS_CHANGED',
          summary: `Task "${existing.title}" moved from ${existing.status} to ${status}${noteSuffix}`,
        });
      }
    });

    const updated = await taskRepository.findByIdWithRelations(taskId);
    return toTaskDto(updated.task, updated.assignee, updated.creator, updated.contact, updated.lead);
  },

  async completeTask({ taskId, actorUser, headerWorkspaceId, completionNote }) {
    const existing = await taskRepository.findByIdRaw(taskId);
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    const access = await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.TASKS_COMPLETE,
      headerWorkspaceId,
    });

    assertMemberTaskOwnership(existing, actorUser.id, access.membership.role);

    const cleanNote = cleanOptional(completionNote) ?? null;

    await db.transaction(async (tx) => {
      await taskRepository.update(
        taskId,
        existing.workspaceId,
        {
          status: 'COMPLETED',
          completedAt: new Date(),
          completedBy: actorUser.id,
          completionNote: cleanNote,
          cancelledAt: null,
        },
        tx
      );

      const summary = cleanNote
        ? `Completed task "${existing.title}" — ${cleanNote}`
        : `Completed task "${existing.title}"`;

      await recordRelatedCrmActivity(tx, {
        workspaceId: existing.workspaceId,
        task: existing,
        actorUserId: actorUser.id,
        actionType: 'COMPLETED',
        summary,
      });
    });

    const updated = await taskRepository.findByIdWithRelations(taskId);
    return toTaskDto(updated.task, updated.assignee, updated.creator, updated.contact, updated.lead);
  },

  async rescheduleTask({ taskId, actorUser, headerWorkspaceId, dueAt, reminderAt }) {
    const existing = await taskRepository.findByIdRaw(taskId);
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    const access = await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.TASKS_RESCHEDULE,
      headerWorkspaceId,
    });

    assertMemberTaskOwnership(existing, actorUser.id, access.membership.role);

    const nextDueAt = dueAt !== undefined ? parseDateOrNull(dueAt) : existing.dueAt;
    const nextReminderAt =
      reminderAt !== undefined ? parseDateOrNull(reminderAt) : existing.reminderAt;
    validateSchedule(nextDueAt, nextReminderAt);

    await db.transaction(async (tx) => {
      await taskRepository.update(
        taskId,
        existing.workspaceId,
        {
          dueAt: nextDueAt,
          reminderAt: nextReminderAt,
          reminderProcessedAt: null,
        },
        tx
      );

      await recordRelatedCrmActivity(tx, {
        workspaceId: existing.workspaceId,
        task: existing,
        actorUserId: actorUser.id,
        actionType: 'RESCHEDULED',
        summary: `Rescheduled task "${existing.title}"`,
      });
    });

    const updated = await taskRepository.findByIdWithRelations(taskId);
    return toTaskDto(updated.task, updated.assignee, updated.creator, updated.contact, updated.lead);
  },

  async addNote({ taskId, actorUser, headerWorkspaceId, note }) {
    const existing = await taskRepository.findByIdRaw(taskId);
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    const access = await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.TASKS_UPDATE,
      headerWorkspaceId,
    });

    assertMemberTaskOwnership(existing, actorUser.id, access.membership.role);

    return crmActivityRepository.create({
      workspaceId: existing.workspaceId,
      entityType: 'TASK',
      entityId: taskId,
      actionType: 'NOTE',
      actorUserId: actorUser.id,
      summary: note.trim(),
    });
  },

  async deleteTask({ taskId, actorUser, headerWorkspaceId }) {
    const existing = await taskRepository.findByIdRaw(taskId);
    if (!existing) {
      throw new NotFoundError('Task not found');
    }

    await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.TASKS_DELETE,
      headerWorkspaceId,
    });

    await taskRepository.softDelete(taskId, existing.workspaceId);
  },
};
