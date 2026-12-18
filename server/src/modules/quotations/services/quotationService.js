import { and, eq } from 'drizzle-orm';
import { env } from '../../../config/env.js';
import { db } from '../../../database/db.js';
import { notifications, quotations } from '../../../database/schema/index.js';
import { generateRandomToken, hashToken } from '../../../common/auth/crypto.js';
import { hasPermission, MEMBER_STATUS, PERMISSIONS, ROLES } from '../../../common/auth/permissions.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../../common/errors/AppError.js';
import { contactRepository } from '../../contacts/repositories/contactRepository.js';
import { automationEngineService } from '../../automation/services/automationEngineService.js';
import { crmConfigRepository } from '../../crmConfig/repositories/crmConfigRepository.js';
import { customFieldValidationService } from '../../crmConfig/services/customFieldValidationService.js';
import { leadRepository } from '../../leads/repositories/leadRepository.js';
import { assertWorkspaceAccess } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { workspaceRepository } from '../../workspaces/repositories/workspaceRepository.js';
import { quotationActivityRepository } from '../repositories/quotationActivityRepository.js';
import { quotationItemRepository } from '../repositories/quotationItemRepository.js';
import { quotationLifecycleRepository } from '../repositories/quotationLifecycleRepository.js';
import { quotationRepository } from '../repositories/quotationRepository.js';
import { quotationTemplateRepository } from '../repositories/quotationTemplateRepository.js';
import { quotationCalculationService } from './quotationCalculationService.js';
import { quotationEmailService } from './quotationEmailService.js';
import { quotationLifecycleService } from './quotationLifecycleService.js';
import { quotationNumberService } from './quotationNumberService.js';
import { quotationPdfService } from './quotationPdfService.js';
import { quotationPublicLinkService } from './quotationPublicLinkService.js';
import { quotationVersionService } from './quotationVersionService.js';

const activeSends = new Set();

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

    const [assigneeId, crmLinks, quotationFieldDefs] = await Promise.all([
      validateAssignee(workspaceId, payload.assignedTo, actorUser.id, actorRole),
      resolveCustomerAndCrmLinks(workspaceId, payload),
      crmConfigRepository.listFields(workspaceId, { entityType: 'QUOTATION' }),
    ]);

    const customFields = customFieldValidationService.validateAndMerge({
      fieldDefinitions: quotationFieldDefs,
      incomingValues: payload.customFields || {},
      mode: 'create',
    });

    let resolvedTemplateId = null;
    if (payload.templateId) {
      const tpl = await quotationTemplateRepository.findById(payload.templateId, workspaceId);
      if (!tpl) {
        throw new NotFoundError('Selected quotation template not found in this workspace');
      }
      resolvedTemplateId = tpl.id;
    } else {
      const templates = await quotationTemplateRepository.listForWorkspace(workspaceId);
      const def = templates.find((t) => t.isDefault && t.isActive !== false);
      resolvedTemplateId = def?.id || null;
    }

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
          templateId: resolvedTemplateId,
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
          customFields,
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
    if (payload.templateId !== undefined) {
      if (payload.templateId) {
        const tpl = await quotationTemplateRepository.findById(
          payload.templateId,
          existing.workspaceId
        );
        if (!tpl) {
          throw new NotFoundError('Selected quotation template not found in this workspace');
        }
        patch.templateId = tpl.id;
      } else {
        patch.templateId = null;
      }
    }
    if (payload.currency !== undefined) patch.currency = payload.currency.toUpperCase();
    if (payload.notes !== undefined) patch.notes = cleanOptional(payload.notes);
    if (payload.termsAndConditions !== undefined) {
      patch.termsAndConditions = cleanOptional(payload.termsAndConditions);
    }
    if (payload.internalRemarks !== undefined) {
      patch.internalRemarks = cleanOptional(payload.internalRemarks);
    }
    if (payload.customFields !== undefined) {
      const quotationFieldDefs = await crmConfigRepository.listFields(existing.workspaceId, {
        entityType: 'QUOTATION',
      });
      patch.customFields = customFieldValidationService.validateAndMerge({
        fieldDefinitions: quotationFieldDefs,
        incomingValues: payload.customFields,
        existingValues: existing.customFields || {},
        mode: 'update',
      });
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

  async sendQuotation({
    quotationId,
    actorUser,
    headerWorkspaceId,
    payload = {},
    transportOverride = null,
  }) {
    if (activeSends.has(quotationId)) {
      throw new ConflictError('Quotation send is already in progress', 'SEND_IN_PROGRESS');
    }

    activeSends.add(quotationId);
    try {
      const record = await quotationRepository.findByIdWithRelations(quotationId);
      if (!record) throw new NotFoundError('Quotation not found');

      const existing = {
        ...record.quotation,
        creator: record.creator,
        assignee: record.assignee,
      };

      const access = await assertWorkspaceAccess({
        workspaceId: existing.workspaceId,
        userId: actorUser.id,
        permission: PERMISSIONS.QUOTATIONS_SEND,
        headerWorkspaceId,
      });

      const isResend =
        Boolean(payload.allowResend) &&
        ['SENT', 'VIEWED', 'NEGOTIATION'].includes(existing.status);

      if (!isResend) {
        quotationLifecycleService.assertTransition(existing.status, 'SENT');
      }

      if (
        quotationLifecycleService.isExpiredByTimezone(
          existing.validUntil,
          access.workspace.timezone
        )
      ) {
        throw new BadRequestError(
          'Cannot send an expired quotation. Please revise its validity date first.',
          undefined,
          'QUOTATION_EXPIRED'
        );
      }

      const recipientEmail = String(
        payload.recipientEmail || existing.customerEmailSnapshot || ''
      ).trim();
      if (!recipientEmail) {
        throw new BadRequestError(
          'A customer email address is required before sending',
          undefined,
          'MISSING_RECIPIENT_EMAIL'
        );
      }

      const items = await quotationItemRepository.listForQuotation(quotationId);
      if (items.length === 0) {
        throw new BadRequestError('Cannot send a quotation with no line items');
      }

      let template = null;
      const targetTemplateId = payload.templateId || existing.templateId || null;
      if (targetTemplateId) {
        template = await quotationTemplateRepository.findById(
          targetTemplateId,
          existing.workspaceId
        );
        if (!template) throw new NotFoundError('Quotation template not found');
      } else {
        const templates = await quotationTemplateRepository.listForWorkspace(existing.workspaceId);
        template = templates.find((t) => t.isDefault) || templates[0] || null;
      }

      const pdfBuffer =
        payload.attachPdf !== false
          ? await quotationPdfService.generateBuffer({
              quotation: existing,
              items,
              workspace: access.workspace,
              template,
            })
          : null;

      const rawToken = generateRandomToken(32);
      const tokenHash = hashToken(rawToken);
      const publicUrl = quotationPublicLinkService.buildPublicUrl(rawToken);
      const expiresInDays = Math.min(Math.max(Number(payload.expiresInDays || 15), 1), 90);
      const linkExpiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
      const resolvedSubject =
        payload.subject?.trim() || `Quotation ${existing.quotationNumber}: ${existing.title}`;

      let delivery;
      try {
        delivery = await quotationEmailService.sendQuotationEmail({
          to: recipientEmail,
          quotation: existing,
          workspace: access.workspace,
          template,
          publicUrl,
          subject: resolvedSubject,
          message: payload.message,
          pdfBuffer,
          transportOverride,
        });
      } catch (emailErr) {
        await quotationLifecycleRepository
          .createEmailLog({
            workspaceId: existing.workspaceId,
            quotationId: existing.id,
            templateId: template?.id || null,
            recipientEmail,
            subject: resolvedSubject,
            provider: env.SMTP_HOST ? 'smtp' : env.EMAIL_PROVIDER || 'dev',
            messageId: null,
            deliveryStatus: 'FAILED',
            errorMessage: emailErr.message || 'Email delivery failed',
            sentBy: actorUser.id,
          })
          .catch(() => {});
        throw emailErr;
      }

      const now = new Date();
      const updated = await db.transaction(async (tx) => {
        await quotationLifecycleRepository.revokeAllActiveLinksForQuotation(
          { workspaceId: existing.workspaceId, quotationId: existing.id },
          tx
        );

        const publicLink = await quotationLifecycleRepository.createPublicLink(
          {
            workspaceId: existing.workspaceId,
            quotationId: existing.id,
            quotationVersion: existing.currentVersion,
            tokenHash,
            expiresAt: linkExpiresAt,
            createdBy: actorUser.id,
          },
          tx
        );

        const nextStatus = existing.status === 'DRAFT' ? 'SENT' : existing.status;
        const [sentQuotation] = await tx
          .update(quotations)
          .set({
            status: nextStatus,
            sentAt: existing.sentAt || now,
            updatedAt: now,
          })
          .where(and(eq(quotations.id, existing.id), eq(quotations.status, existing.status)))
          .returning();

        if (!sentQuotation) {
          throw new ConflictError('Quotation status changed concurrently', 'STATUS_CONFLICT');
        }

        await quotationLifecycleRepository.createEmailLog(
          {
            workspaceId: existing.workspaceId,
            quotationId: existing.id,
            templateId: template?.id || null,
            recipientEmail,
            subject: resolvedSubject,
            provider: delivery.provider,
            messageId: delivery.messageId,
            deliveryStatus: delivery.deliveryStatus,
            errorMessage: null,
            sentBy: actorUser.id,
          },
          tx
        );

        await quotationActivityRepository.create(
          {
            workspaceId: existing.workspaceId,
            quotationId: existing.id,
            performedBy: actorUser.id,
            activityType: 'SENT',
            description: `Sent quotation ${existing.quotationNumber} (v${existing.currentVersion}) to ${recipientEmail}`,
            metadata: {
              recipientEmail,
              provider: delivery.provider,
              messageId: delivery.messageId,
              deliveryStatus: delivery.deliveryStatus,
              publicLinkId: publicLink.id,
            },
          },
          tx
        );

        if (existing.assignedTo && existing.assignedTo !== actorUser.id) {
          await tx
            .insert(notifications)
            .values({
              workspaceId: existing.workspaceId,
              recipientUserId: existing.assignedTo,
              type: 'QUOTATION_SENT',
              title: `Quotation sent: ${existing.quotationNumber}`,
              message: `${actorUser.name} sent ${existing.quotationNumber} to ${recipientEmail}.`,
              entityType: 'QUOTATION',
              entityId: existing.id,
              dedupeKey: `QUOTATION_SENT:${existing.id}:v${existing.currentVersion}:${existing.assignedTo}`.slice(0, 180),
            })
            .onConflictDoNothing();
        }

        return { quotation: sentQuotation, publicLink };
      });

      await automationEngineService
        .dispatchTrigger({
          workspaceId: existing.workspaceId,
          triggerType: 'QUOTATION_SENT',
          triggerEventId: `quotation_sent:${existing.id}:v${existing.currentVersion}`,
          entityType: 'QUOTATION',
          entityId: existing.id,
          context: {
            entityTitle: `${existing.quotationNumber} (${existing.customerNameSnapshot || 'Customer'})`,
            ownerUserId: existing.assignedTo || existing.createdBy || actorUser.id,
            leadId: existing.leadId,
            contactId: existing.contactId,
            suggestedTitle: `Follow up on quotation ${existing.quotationNumber}`,
          },
        })
        .catch(() => {});

      return {
        quotation: updated.quotation,
        publicLink: {
          id: updated.publicLink.id,
          expiresAt: updated.publicLink.expiresAt,
          quotationVersion: updated.publicLink.quotationVersion,
          publicUrl,
        },
        delivery,
      };
    } finally {
      activeSends.delete(quotationId);
    }
  },

  async reviseQuotation({ quotationId, actorUser, headerWorkspaceId, payload }) {
    const existing = await quotationRepository.findByIdRaw(quotationId);
    if (!existing) throw new NotFoundError('Quotation not found');

    const access = await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_REVISE,
      headerWorkspaceId,
    });
    assertMemberQuotationOwnership(existing, actorUser.id, access.membership.role);

    if (!quotationLifecycleService.canRevise(existing.status)) {
      throw new BadRequestError(
        `Cannot revise a quotation in ${existing.status} status`,
        undefined,
        'QUOTATION_NOT_REVISABLE'
      );
    }

    const existingItems = await quotationItemRepository.listForQuotation(quotationId);
    const itemsInput =
      payload.items && payload.items.length > 0
        ? payload.items
        : existingItems.map((it) => ({
            itemType: it.itemType,
            name: it.name,
            description: it.description,
            sku: it.sku,
            quantity: Number(it.quantity),
            unit: it.unit,
            unitPrice: Number(it.unitPrice),
            discountType: it.discountType,
            discountValue: Number(it.discountValue),
            taxRate: Number(it.taxRate),
          }));

    const nextIssueDate = payload.issueDate || existing.issueDate;
    const nextValidUntil = payload.validUntil || existing.validUntil;
    const { issue, valid } = validateDates(nextIssueDate, nextValidUntil);

    const nextDiscountType =
      payload.discountType !== undefined ? payload.discountType : existing.discountType;
    const nextDiscountValue =
      payload.discountValue !== undefined
        ? payload.discountValue
        : Number(existing.discountValue || 0);

    const calculated = quotationCalculationService.calculate({
      items: itemsInput,
      discountType: nextDiscountType,
      discountValue: nextDiscountValue,
    });

    const nextVersion = existing.currentVersion + 1;
    const now = new Date();
    const changeSummary =
      payload.changeSummary?.trim() ||
      `Revised from v${existing.currentVersion} (${existing.status}) to v${nextVersion} (DRAFT)`;

    const result = await db.transaction(async (tx) => {
      await quotationLifecycleRepository.revokeAllActiveLinksForQuotation(
        { workspaceId: existing.workspaceId, quotationId: existing.id },
        tx
      );

      const updatedQuotation = await quotationRepository.update(
        existing.id,
        existing.workspaceId,
        {
          title: payload.title !== undefined ? payload.title.trim() : existing.title,
          issueDate: issue,
          validUntil: valid,
          currency:
            payload.currency !== undefined
              ? payload.currency.toUpperCase()
              : existing.currency,
          status: 'DRAFT',
          currentVersion: nextVersion,
          subtotal: calculated.subtotal,
          discountType: calculated.discountType,
          discountValue: calculated.discountValue,
          discountAmount: calculated.discountAmount,
          taxAmount: calculated.taxAmount,
          grandTotal: calculated.grandTotal,
          notes: payload.notes !== undefined ? cleanOptional(payload.notes) : existing.notes,
          termsAndConditions:
            payload.termsAndConditions !== undefined
              ? cleanOptional(payload.termsAndConditions)
              : existing.termsAndConditions,
          internalRemarks:
            payload.internalRemarks !== undefined
              ? cleanOptional(payload.internalRemarks)
              : existing.internalRemarks,
          expiredAt: null,
          rejectedAt: null,
          updatedAt: now,
        },
        tx
      );

      const insertedItems = await quotationItemRepository.replaceForQuotation(
        {
          workspaceId: existing.workspaceId,
          quotationId: existing.id,
          items: calculated.items,
        },
        tx
      );

      await quotationVersionService.createVersionSnapshot(
        {
          workspaceId: existing.workspaceId,
          quotation: updatedQuotation,
          items: insertedItems,
          changeSummary,
          actorUserId: actorUser.id,
        },
        tx
      );

      await quotationActivityRepository.create(
        {
          workspaceId: existing.workspaceId,
          quotationId: existing.id,
          performedBy: actorUser.id,
          activityType: 'REVISED',
          description: changeSummary,
          metadata: {
            previousVersion: existing.currentVersion,
            previousStatus: existing.status,
            newVersion: nextVersion,
          },
        },
        tx
      );

      return { quotation: updatedQuotation, items: insertedItems };
    });

    return result;
  },

  async cancelQuotation({ quotationId, actorUser, headerWorkspaceId, reason = null }) {
    const existing = await quotationRepository.findByIdRaw(quotationId);
    if (!existing) throw new NotFoundError('Quotation not found');

    const access = await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_CANCEL,
      headerWorkspaceId,
    });
    assertMemberQuotationOwnership(existing, actorUser.id, access.membership.role);

    quotationLifecycleService.assertTransition(existing.status, 'CANCELLED');

    return db.transaction(async (tx) => {
      await quotationLifecycleRepository.revokeAllActiveLinksForQuotation(
        { workspaceId: existing.workspaceId, quotationId: existing.id },
        tx
      );

      const updated = await quotationRepository.update(
        existing.id,
        existing.workspaceId,
        { status: 'CANCELLED', updatedAt: new Date() },
        tx
      );

      await quotationActivityRepository.create(
        {
          workspaceId: existing.workspaceId,
          quotationId: existing.id,
          performedBy: actorUser.id,
          activityType: 'CANCELLED',
          description: reason ? `Cancelled: ${reason}` : `Cancelled quotation ${existing.quotationNumber}`,
          metadata: { reason: reason || null },
        },
        tx
      );

      return updated;
    });
  },

  async getLifecycleSummary({ quotationId, actorUser, headerWorkspaceId }) {
    const existing = await quotationRepository.findByIdRaw(quotationId);
    if (!existing) throw new NotFoundError('Quotation not found');

    await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_READ,
      headerWorkspaceId,
    });

    const [acceptance, rejection, negotiations, publicLinks, emailLogs] = await Promise.all([
      quotationLifecycleRepository.findAcceptanceByQuotation({
        workspaceId: existing.workspaceId,
        quotationId,
      }),
      quotationLifecycleRepository.findRejectionByQuotation({
        workspaceId: existing.workspaceId,
        quotationId,
      }),
      quotationLifecycleRepository.listNegotiations({
        workspaceId: existing.workspaceId,
        quotationId,
      }),
      quotationLifecycleRepository.listPublicLinks({
        workspaceId: existing.workspaceId,
        quotationId,
      }),
      quotationLifecycleRepository.listEmailLogs({
        workspaceId: existing.workspaceId,
        quotationId,
      }),
    ]);

    return {
      status: existing.status,
      currentVersion: existing.currentVersion,
      sentAt: existing.sentAt,
      viewedAt: existing.viewedAt,
      acceptedAt: existing.acceptedAt,
      rejectedAt: existing.rejectedAt,
      expiredAt: existing.expiredAt,
      acceptance,
      rejection,
      negotiations,
      publicLinks,
      emailLogs,
    };
  },

  async changeTemplate({ quotationId, templateId, actorUser, headerWorkspaceId }) {
    const existing = await quotationRepository.findByIdRaw(quotationId);
    if (!existing) throw new NotFoundError('Quotation not found');

    const access = await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_UPDATE,
      headerWorkspaceId,
    });
    assertMemberQuotationOwnership(existing, actorUser.id, access.membership.role);

    if (['ACCEPTED', 'CANCELLED', 'CONVERTED'].includes(existing.status)) {
      throw new BadRequestError(`Cannot change template on a ${existing.status} quotation`);
    }

    const tpl = await quotationTemplateRepository.findById(templateId, existing.workspaceId);
    if (!tpl || tpl.isActive === false) {
      throw new NotFoundError('Active quotation template not found in this workspace');
    }

    return db.transaction(async (tx) => {
      const updated = await quotationRepository.update(
        existing.id,
        existing.workspaceId,
        { templateId: tpl.id, updatedAt: new Date() },
        tx
      );
      await quotationActivityRepository.create(
        {
          workspaceId: existing.workspaceId,
          quotationId: existing.id,
          performedBy: actorUser.id,
          activityType: 'UPDATED',
          description: `Changed quotation template to "${tpl.name}"`,
          metadata: { templateId: tpl.id, templateName: tpl.name },
        },
        tx
      );
      return updated;
    });
  },

  async respondToNegotiation({
    quotationId,
    negotiationId,
    actorUser,
    headerWorkspaceId,
    payload,
  }) {
    const existing = await quotationRepository.findByIdRaw(quotationId);
    if (!existing) throw new NotFoundError('Quotation not found');

    await assertWorkspaceAccess({
      workspaceId: existing.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_UPDATE,
      headerWorkspaceId,
    });

    const neg = await quotationLifecycleRepository.findNegotiationById({
      negotiationId,
      quotationId,
      workspaceId: existing.workspaceId,
    });
    if (!neg) throw new NotFoundError('Negotiation request not found');

    return db.transaction(async (tx) => {
      const updated = await quotationLifecycleRepository.updateNegotiation(
        {
          negotiationId,
          workspaceId: existing.workspaceId,
          patch: {
            status: payload.status,
            resolutionNote: payload.resolutionNote ? payload.resolutionNote.trim() : neg.resolutionNote,
            resolvedAt: ['ACCEPTED', 'DECLINED', 'RESOLVED'].includes(payload.status)
              ? new Date()
              : null,
            resolvedBy: actorUser.id,
          },
        },
        tx
      );

      await quotationActivityRepository.create(
        {
          workspaceId: existing.workspaceId,
          quotationId: existing.id,
          performedBy: actorUser.id,
          activityType: 'UPDATED',
          description: `Negotiation request marked ${payload.status}`,
          metadata: { negotiationId, status: payload.status },
        },
        tx
      );

      return updated;
    });
  },
};
