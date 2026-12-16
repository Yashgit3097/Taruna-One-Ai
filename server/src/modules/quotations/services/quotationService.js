import { db } from '../../../database/db.js';
import { hasPermission, MEMBER_STATUS, PERMISSIONS, ROLES } from '../../../common/auth/permissions.js';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../../common/errors/AppError.js';
import { contactRepository } from '../../contacts/repositories/contactRepository.js';
import { leadRepository } from '../../leads/repositories/leadRepository.js';
import { assertWorkspaceAccess } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { workspaceRepository } from '../../workspaces/repositories/workspaceRepository.js';
import { quotationActivityRepository } from '../repositories/quotationActivityRepository.js';
import { quotationItemRepository } from '../repositories/quotationItemRepository.js';
import { quotationRepository } from '../repositories/quotationRepository.js';
import { quotationCalculationService } from './quotationCalculationService.js';
import { quotationNumberService } from './quotationNumberService.js';
import { quotationVersionService } from './quotationVersionService.js';

function cleanOptional(value) {
  if (value === undefined) return undefined;
  const trimmed = String(value || '').trim();
  return trimmed ? trimmed : null;
}

function assertMemberQuotationOwnership(quotation, actorUserId, actorRole) {
  if (actorRole === ROLES.MEMBER) {
    const allowed = quotation.createdBy === actorUserId || quotation.assignedTo === actorUserId;
    if (!allowed) {
      throw new ForbiddenError('Members can only modify quotations created by or assigned to them');
    }
  }
}

async function validateAssignee(workspaceId, assignedTo, actorUserId, actorRole) {
  if (!assignedTo) return null;
  if (assignedTo !== actorUserId && !hasPermission(actorRole, PERMISSIONS.QUOTATIONS_ASSIGN)) {
    throw new ForbiddenError('You do not have permission to assign quotations to other employees');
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

async function resolveCustomerAndCrmLinks(workspaceId, payload) {
  let contact = null;
  let lead = null;

  if (payload.contactId) {
    contact = await contactRepository.findByIdRaw(payload.contactId);
    if (!contact || contact.workspaceId !== workspaceId) {
      throw new BadRequestError(
        'Selected contact does not belong to this workspace',
        undefined,
        'INVALID_CONTACT'
      );
    }
  }

  if (payload.leadId) {
    lead = await leadRepository.findByIdRaw(payload.leadId);
    if (!lead || lead.workspaceId !== workspaceId) {
      throw new BadRequestError(
        'Selected lead does not belong to this workspace',
        undefined,
        'INVALID_LEAD'
      );
    }
    if (!contact && lead.contactId) {
      const linked = await contactRepository.findByIdRaw(lead.contactId);
      if (linked && linked.workspaceId === workspaceId) {
        contact = linked;
      }
    }
  }

  const contactAddress = contact
    ? [contact.address, contact.city, contact.state, contact.postalCode, contact.country]
        .filter(Boolean)
        .join(', ')
    : null;

  const customerNameSnapshot =
    cleanOptional(payload.customerNameSnapshot) ||
    (contact
      ? [contact.firstName, contact.lastName].filter(Boolean).join(' ') +
        (contact.companyName ? ` (${contact.companyName})` : '')
      : lead?.companyName || null);

  const customerEmailSnapshot =
    cleanOptional(payload.customerEmailSnapshot) || contact?.email || lead?.email || null;
  const customerPhoneSnapshot =
    cleanOptional(payload.customerPhoneSnapshot) || contact?.phone || lead?.phone || null;
  const customerAddressSnapshot =
    cleanOptional(payload.customerAddressSnapshot) || contactAddress || null;

  return {
    contactId: payload.contactId ? payload.contactId : null,
    leadId: payload.leadId ? payload.leadId : null,
    customerNameSnapshot,
    customerEmailSnapshot,
    customerPhoneSnapshot,
    customerAddressSnapshot,
  };
}

function validateDates(issueDate, validUntil) {
  const issue = new Date(issueDate);
  const valid = new Date(validUntil);
  if (Number.isNaN(issue.getTime()) || Number.isNaN(valid.getTime())) {
    throw new BadRequestError('Invalid issue date or validity date');
  }
  if (valid.getTime() < issue.getTime()) {
    throw new BadRequestError(
      'Validity date cannot precede issue date',
      undefined,
      'INVALID_VALIDITY_DATE'
    );
  }
  return { issue, valid };
}

export const quotationService = {
  async createQuotation({ workspaceId, actorUser, actorRole, payload }) {
    const { issue, valid } = validateDates(payload.issueDate, payload.validUntil);

    const [assigneeId, crmLinks] = await Promise.all([
      validateAssignee(workspaceId, payload.assignedTo, actorUser.id, actorRole),
      resolveCustomerAndCrmLinks(workspaceId, payload),
    ]);

    const calculated = quotationCalculationService.calculate({
      items: payload.items,
      discountType: payload.discountType,
      discountValue: payload.discountValue,
    });

    const createdId = await db.transaction(async (tx) => {
      const quotationNumber = await quotationNumberService.generateNextNumber(
        workspaceId,
        { issueDate: issue },
        tx
      );

      const quotation = await quotationRepository.create(
        {
          workspaceId,
          quotationNumber,
          contactId: crmLinks.contactId,
          leadId: crmLinks.leadId,
          createdBy: actorUser.id,
          assignedTo: assigneeId,
          title: payload.title.trim(),
          customerNameSnapshot: crmLinks.customerNameSnapshot,
          customerEmailSnapshot: crmLinks.customerEmailSnapshot,
          customerPhoneSnapshot: crmLinks.customerPhoneSnapshot,
          customerAddressSnapshot: crmLinks.customerAddressSnapshot,
          issueDate: issue,
          validUntil: valid,
          status: 'DRAFT',
          currency: payload.currency.toUpperCase(),
          subtotal: calculated.totals.subtotal,
          discountType: calculated.totals.discountType,
          discountValue: calculated.totals.discountValue,
          discountAmount: calculated.totals.discountAmount,
          taxAmount: calculated.totals.taxAmount,
          grandTotal: calculated.totals.grandTotal,
          notes: cleanOptional(payload.notes) ?? null,
          termsAndConditions: cleanOptional(payload.termsAndConditions) ?? null,
          internalRemarks: cleanOptional(payload.internalRemarks) ?? null,
          currentVersion: 1,
        },
        tx
      );

      const savedItems = await quotationItemRepository.replaceForQuotation(
        { workspaceId, quotationId: quotation.id, items: calculated.items },
        tx
      );

      await quotationVersionService.createVersionSnapshot(
        {
          workspaceId,
          quotation,
          items: savedItems,
          changeSummary: 'Initial draft created',
          actorUserId: actorUser.id,
        },
        tx
      );

      await quotationActivityRepository.create(
        {
          workspaceId,
          quotationId: quotation.id,
          performedBy: actorUser.id,
          activityType: 'CREATED',
          description: `Created quotation ${quotation.quotationNumber} (${quotation.title})`,
          metadata: { quotationNumber: quotation.quotationNumber, grandTotal: quotation.grandTotal },
        },
        tx
      );

      return quotation.id;
    });

    return this.getQuotation({
      quotationId: createdId,
      actorUser,
      headerWorkspaceId: workspaceId,
    });
  },

  async listQuotations({ workspaceId, query }) {
    const res = await quotationRepository.list({ workspaceId, ...query });
    return {
      items: res.items.map((r) => ({
        ...r.quotation,
        creator: r.creator,
        assignee: r.assignee,
      })),
      pagination: res.pagination,
    };
  },

  async getQuotation({ quotationId, actorUser, headerWorkspaceId }) {
    const record = await quotationRepository.findByIdWithRelations(quotationId);
    if (!record) {
      throw new NotFoundError('Quotation not found');
    }

    await assertWorkspaceAccess({
      workspaceId: record.quotation.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_READ,
      headerWorkspaceId,
    });

    const [items, versions, activitiesResult] = await Promise.all([
      quotationItemRepository.listForQuotation(quotationId),
      quotationActivityRepository.listVersions({
        workspaceId: record.quotation.workspaceId,
        quotationId,
      }),
      quotationActivityRepository.listForQuotation({
        workspaceId: record.quotation.workspaceId,
        quotationId,
        page: 1,
        limit: 25,
      }),
    ]);

    return {
      quotation: {
        ...record.quotation,
        creator: record.creator,
        assignee: record.assignee,
        contact: record.contact,
        lead: record.lead,
      },
      items,
      latestVersion: versions[0] || null,
      activities: activitiesResult.items,
    };
  },

  async updateQuotation({ quotationId, actorUser, headerWorkspaceId, payload }) {
    const existing = await quotationRepository.findByIdRaw(quotationId);
    if (!existing) {
      throw new NotFoundError('Quotation not found');
    }

    const access = await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_UPDATE,
      headerWorkspaceId,
    });

    assertMemberQuotationOwnership(existing, actorUser.id, access.membership.role);

    if (existing.status !== 'DRAFT') {
      throw new BadRequestError(
        `Quotations in ${existing.status} status cannot be edited directly`,
        undefined,
        'QUOTATION_NOT_EDITABLE'
      );
    }

    const nextIssue = payload.issueDate !== undefined ? payload.issueDate : existing.issueDate;
    const nextValid = payload.validUntil !== undefined ? payload.validUntil : existing.validUntil;
    const { issue, valid } = validateDates(nextIssue, nextValid);

    const existingItems = await quotationItemRepository.listForQuotation(quotationId);
    const itemsForCalc = payload.items ?? existingItems;

    const calculated = quotationCalculationService.calculate({
      items: itemsForCalc,
      discountType: payload.discountType ?? existing.discountType,
      discountValue: payload.discountValue ?? existing.discountValue,
    });

    const patch = {
      issueDate: issue,
      validUntil: valid,
      subtotal: calculated.totals.subtotal,
      discountType: calculated.totals.discountType,
      discountValue: calculated.totals.discountValue,
      discountAmount: calculated.totals.discountAmount,
      taxAmount: calculated.totals.taxAmount,
      grandTotal: calculated.totals.grandTotal,
    };

    if (payload.title !== undefined) patch.title = payload.title.trim();
    if (payload.currency !== undefined) patch.currency = payload.currency.toUpperCase();
    if (payload.notes !== undefined) patch.notes = cleanOptional(payload.notes);
    if (payload.termsAndConditions !== undefined) {
      patch.termsAndConditions = cleanOptional(payload.termsAndConditions);
    }
    if (payload.internalRemarks !== undefined) {
      patch.internalRemarks = cleanOptional(payload.internalRemarks);
    }

    if (payload.assignedTo !== undefined && payload.assignedTo !== existing.assignedTo) {
      patch.assignedTo = await validateAssignee(
        existing.workspaceId,
        payload.assignedTo,
        actorUser.id,
        access.membership.role
      );
    }

    if (payload.contactId !== undefined || payload.leadId !== undefined) {
      const links = await resolveCustomerAndCrmLinks(existing.workspaceId, {
        contactId: payload.contactId !== undefined ? payload.contactId : existing.contactId,
        leadId: payload.leadId !== undefined ? payload.leadId : existing.leadId,
      });
      patch.contactId = links.contactId;
      patch.leadId = links.leadId;
    }

    await db.transaction(async (tx) => {
      await quotationRepository.update(quotationId, existing.workspaceId, patch, tx);

      if (payload.items !== undefined) {
        await quotationItemRepository.replaceForQuotation(
          { workspaceId: existing.workspaceId, quotationId, items: calculated.items },
          tx
        );
      }

      await quotationActivityRepository.create(
        {
          workspaceId: existing.workspaceId,
          quotationId,
          performedBy: actorUser.id,
          activityType: 'UPDATED',
          description: `Updated draft quotation ${existing.quotationNumber}`,
          metadata: { grandTotal: calculated.totals.grandTotal },
        },
        tx
      );
    });

    return this.getQuotation({
      quotationId,
      actorUser,
      headerWorkspaceId: existing.workspaceId,
    });
  },

  async deleteQuotation({ quotationId, actorUser, headerWorkspaceId }) {
    const existing = await quotationRepository.findByIdRaw(quotationId);
    if (!existing) {
      throw new NotFoundError('Quotation not found');
    }

    await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_DELETE,
      headerWorkspaceId,
    });

    if (existing.status === 'ACCEPTED' || existing.status === 'CONVERTED') {
      throw new BadRequestError(
        `Cannot delete a quotation with status ${existing.status}`,
        undefined,
        'CANNOT_DELETE_QUOTATION'
      );
    }

    await db.transaction(async (tx) => {
      await quotationRepository.softDelete(quotationId, existing.workspaceId, tx);
      await quotationActivityRepository.create(
        {
          workspaceId: existing.workspaceId,
          quotationId,
          performedBy: actorUser.id,
          activityType: 'CANCELLED',
          description: `Deleted quotation ${existing.quotationNumber}`,
        },
        tx
      );
    });
  },

  async listActivities({ quotationId, actorUser, headerWorkspaceId, page, limit }) {
    const existing = await quotationRepository.findByIdRaw(quotationId);
    if (!existing) throw new NotFoundError('Quotation not found');

    await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_READ,
      headerWorkspaceId,
    });

    return quotationActivityRepository.listForQuotation({
      workspaceId: existing.workspaceId,
      quotationId,
      page,
      limit,
    });
  },

  async listVersions({ quotationId, actorUser, headerWorkspaceId }) {
    const existing = await quotationRepository.findByIdRaw(quotationId);
    if (!existing) throw new NotFoundError('Quotation not found');

    await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_READ,
      headerWorkspaceId,
    });

    return quotationActivityRepository.listVersions({
      workspaceId: existing.workspaceId,
      quotationId,
    });
  },
};
