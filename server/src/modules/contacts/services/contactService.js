import { db } from '../../../database/db.js';
import { MEMBER_STATUS, PERMISSIONS } from '../../../common/auth/permissions.js';
import { BadRequestError, NotFoundError } from '../../../common/errors/AppError.js';
import { crmActivityRepository } from '../../crm/repositories/crmActivityRepository.js';
import { crmConfigRepository } from '../../crmConfig/repositories/crmConfigRepository.js';
import { customFieldValidationService } from '../../crmConfig/services/customFieldValidationService.js';
import { taskRepository } from '../../tasks/repositories/taskRepository.js';
import { assertWorkspaceAccess } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { workspaceRepository } from '../../workspaces/repositories/workspaceRepository.js';
import { toContactDto } from '../mappers/contactMapper.js';
import { contactRepository } from '../repositories/contactRepository.js';

function cleanOptional(value) {
  if (value === undefined) return undefined;
  const trimmed = String(value || '').trim();
  return trimmed ? trimmed : null;
}

async function validateWorkspaceAssignee(workspaceId, assignedTo) {
  if (!assignedTo) return null;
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

export const contactService = {
  async createContact({ workspaceId, actorUser, payload }) {
    const [assigneeId, fieldDefs] = await Promise.all([
      validateWorkspaceAssignee(workspaceId, payload.assignedTo),
      crmConfigRepository.listFields(workspaceId, { entityType: 'CONTACT' }),
    ]);

    const customFields = customFieldValidationService.validateAndMerge({
      fieldDefinitions: fieldDefs,
      incomingValues: payload.customFields || {},
      mode: 'create',
    });

    const created = await db.transaction(async (tx) => {
      const contact = await contactRepository.create(
        {
          workspaceId,
          firstName: payload.firstName.trim(),
          lastName: (payload.lastName || '').trim(),
          companyName: cleanOptional(payload.companyName) ?? null,
          email: payload.email ? payload.email.trim().toLowerCase() : null,
          phone: cleanOptional(payload.phone) ?? null,
          alternatePhone: cleanOptional(payload.alternatePhone) ?? null,
          jobTitle: cleanOptional(payload.jobTitle) ?? null,
          contactType: payload.contactType,
          website: cleanOptional(payload.website) ?? null,
          address: cleanOptional(payload.address) ?? null,
          city: cleanOptional(payload.city) ?? null,
          state: cleanOptional(payload.state) ?? null,
          country: cleanOptional(payload.country) ?? null,
          postalCode: cleanOptional(payload.postalCode) ?? null,
          description: cleanOptional(payload.description) ?? null,
          tags: payload.tags || [],
          customFields,
          assignedTo: assigneeId,
          createdBy: actorUser.id,
        },
        tx
      );

      await crmActivityRepository.create(
        {
          workspaceId,
          entityType: 'CONTACT',
          entityId: contact.id,
          actionType: 'CREATED',
          actorUserId: actorUser.id,
          summary: `Created contact ${[contact.firstName, contact.lastName].filter(Boolean).join(' ')}`,
        },
        tx
      );

      return contact;
    });

    const full = await contactRepository.findByIdWithAssignee(created.id);
    return toContactDto(full.contact, full.assignee);
  },

  async listContacts({ workspaceId, query }) {
    const result = await contactRepository.list({
      workspaceId,
      ...query,
    });
    return {
      items: result.items.map((r) => toContactDto(r.contact, r.assignee)),
      pagination: result.pagination,
    };
  },

  async getContact({ contactId, actorUser, headerWorkspaceId }) {
    const record = await contactRepository.findByIdWithAssignee(contactId);
    if (!record) {
      throw new NotFoundError('Contact not found');
    }

    await assertWorkspaceAccess({
      workspaceId: record.contact.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.CONTACTS_READ,
      headerWorkspaceId,
    });

    const [relatedLeads, relatedTasks, activities] = await Promise.all([
      contactRepository.listRelatedLeads(record.contact.workspaceId, contactId),
      taskRepository.listByRelatedEntity(record.contact.workspaceId, { contactId }),
      crmActivityRepository.listForEntity({
        workspaceId: record.contact.workspaceId,
        entityType: 'CONTACT',
        entityId: contactId,
      }),
    ]);

    return {
      contact: toContactDto(record.contact, record.assignee),
      relatedLeads: relatedLeads.map((l) => ({
        id: l.id,
        title: l.title,
        status: l.status,
        priority: l.priority,
        estimatedValue: Number(l.estimatedValue || 0),
        expectedClosingDate: l.expectedClosingDate,
      })),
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

  async updateContact({ contactId, actorUser, headerWorkspaceId, payload }) {
    const existing = await contactRepository.findByIdRaw(contactId);
    if (!existing) {
      throw new NotFoundError('Contact not found');
    }

    await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.CONTACTS_UPDATE,
      headerWorkspaceId,
    });

    const patch = {};
    if (payload.firstName !== undefined) patch.firstName = payload.firstName.trim();
    if (payload.lastName !== undefined) patch.lastName = payload.lastName.trim();
    if (payload.companyName !== undefined) patch.companyName = cleanOptional(payload.companyName);
    if (payload.email !== undefined) {
      patch.email = payload.email ? payload.email.trim().toLowerCase() : null;
    }
    if (payload.phone !== undefined) patch.phone = cleanOptional(payload.phone);
    if (payload.alternatePhone !== undefined) {
      patch.alternatePhone = cleanOptional(payload.alternatePhone);
    }
    if (payload.jobTitle !== undefined) patch.jobTitle = cleanOptional(payload.jobTitle);
    if (payload.contactType !== undefined) patch.contactType = payload.contactType;
    if (payload.website !== undefined) patch.website = cleanOptional(payload.website);
    if (payload.address !== undefined) patch.address = cleanOptional(payload.address);
    if (payload.city !== undefined) patch.city = cleanOptional(payload.city);
    if (payload.state !== undefined) patch.state = cleanOptional(payload.state);
    if (payload.country !== undefined) patch.country = cleanOptional(payload.country);
    if (payload.postalCode !== undefined) patch.postalCode = cleanOptional(payload.postalCode);
    if (payload.description !== undefined) patch.description = cleanOptional(payload.description);
    if (payload.tags !== undefined) patch.tags = payload.tags;
    if (payload.customFields !== undefined) {
      const fieldDefs = await crmConfigRepository.listFields(existing.workspaceId, {
        entityType: 'CONTACT',
      });
      patch.customFields = customFieldValidationService.validateAndMerge({
        fieldDefinitions: fieldDefs,
        incomingValues: payload.customFields,
        existingValues: existing.customFields || {},
        mode: 'update',
      });
    }
    if (payload.assignedTo !== undefined) {
      patch.assignedTo = await validateWorkspaceAssignee(existing.workspaceId, payload.assignedTo);
    }

    await db.transaction(async (tx) => {
      await contactRepository.update(contactId, existing.workspaceId, patch, tx);
      await crmActivityRepository.create(
        {
          workspaceId: existing.workspaceId,
          entityType: 'CONTACT',
          entityId: contactId,
          actionType: 'UPDATED',
          actorUserId: actorUser.id,
          summary: 'Updated contact details',
        },
        tx
      );
    });

    const updated = await contactRepository.findByIdWithAssignee(contactId);
    return toContactDto(updated.contact, updated.assignee);
  },

  async addNote({ contactId, actorUser, headerWorkspaceId, note }) {
    const existing = await contactRepository.findByIdRaw(contactId);
    if (!existing) {
      throw new NotFoundError('Contact not found');
    }

    await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.CONTACTS_UPDATE,
      headerWorkspaceId,
    });

    return crmActivityRepository.create({
      workspaceId: existing.workspaceId,
      entityType: 'CONTACT',
      entityId: contactId,
      actionType: 'NOTE',
      actorUserId: actorUser.id,
      summary: note.trim(),
    });
  },

  async deleteContact({ contactId, actorUser, headerWorkspaceId }) {
    const existing = await contactRepository.findByIdRaw(contactId);
    if (!existing) {
      throw new NotFoundError('Contact not found');
    }

    await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.CONTACTS_DELETE,
      headerWorkspaceId,
    });

    await contactRepository.softDelete(contactId, existing.workspaceId);
  },
};
