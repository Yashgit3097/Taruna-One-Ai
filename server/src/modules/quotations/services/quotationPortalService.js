import { eq } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { notifications, quotations } from '../../../database/schema/index.js';
import { hashToken } from '../../../common/auth/crypto.js';
import { AppError, BadRequestError, ConflictError, NotFoundError } from '../../../common/errors/AppError.js';
import { crmConfigRepository } from '../../crmConfig/repositories/crmConfigRepository.js';
import { quotationActivityRepository } from '../repositories/quotationActivityRepository.js';
import { quotationItemRepository } from '../repositories/quotationItemRepository.js';
import { quotationLifecycleRepository } from '../repositories/quotationLifecycleRepository.js';
import { quotationTemplateRepository } from '../repositories/quotationTemplateRepository.js';
import { quotationLifecycleService } from './quotationLifecycleService.js';
import { quotationPdfService } from './quotationPdfService.js';

const VIEW_DEDUPE_MS = 15 * 60 * 1000; // 15 minutes

async function notifyWorkspaceStakeholders({ quotation, type, title, message }, tx) {
  const recipients = Array.from(
    new Set([quotation.assignedTo, quotation.createdBy].filter(Boolean))
  );
  if (recipients.length === 0) return;

  const stamp = Date.now();
  await tx
    .insert(notifications)
    .values(
      recipients.map((recipientUserId) => ({
        workspaceId: quotation.workspaceId,
        recipientUserId,
        type,
        title,
        message,
        entityType: 'QUOTATION',
        entityId: quotation.id,
        dedupeKey: `${type}:${quotation.id}:${recipientUserId}:${stamp}`.slice(0, 180),
      }))
    )
    .onConflictDoNothing();
}

async function resolveValidLink(rawToken) {
  const tokenHash = hashToken(rawToken);
  const row = await quotationLifecycleRepository.findPublicLinkByTokenHash(tokenHash);
  if (!row) {
    throw new NotFoundError('Quotation link is invalid or unavailable', 'INVALID_PUBLIC_LINK');
  }

  const { link, quotation, workspace } = row;
  if (link.revokedAt) {
    throw new AppError('This quotation link has been revoked', 410, 'PUBLIC_LINK_REVOKED');
  }
  if (new Date(link.expiresAt).getTime() <= Date.now()) {
    throw new AppError('This quotation link has expired', 410, 'PUBLIC_LINK_EXPIRED');
  }
  if (link.quotationVersion !== quotation.currentVersion) {
    throw new AppError(
      'A newer revision of this quotation has been issued. Please request the updated link.',
      410,
      'PUBLIC_LINK_SUPERSEDED'
    );
  }

  // Lazy timezone-safe expiry check
  if (
    ['SENT', 'VIEWED', 'NEGOTIATION'].includes(quotation.status) &&
    quotationLifecycleService.isExpiredByTimezone(quotation.validUntil, workspace.timezone)
  ) {
    const expiredAt = new Date();
    await db.transaction(async (tx) => {
      await tx
        .update(quotations)
        .set({ status: 'EXPIRED', expiredAt, updatedAt: expiredAt })
        .where(eq(quotations.id, quotation.id));
      await quotationActivityRepository.create(
        {
          workspaceId: quotation.workspaceId,
          quotationId: quotation.id,
          performedBy: quotation.createdBy,
          activityType: 'EXPIRED',
          description: `Quotation ${quotation.quotationNumber} expired after validity date`,
          metadata: { validUntil: quotation.validUntil },
        },
        tx
      );
    });
    quotation.status = 'EXPIRED';
    quotation.expiredAt = expiredAt;
  }

  return { link, quotation, workspace };
}

function sanitizePublicPayload({
  quotation,
  items,
  workspace,
  template,
  quotationFields = [],
  acceptance,
  rejection,
  negotiations,
}) {
  return {
    quotation: {
      quotationNumber: quotation.quotationNumber,
      title: quotation.title,
      status: quotation.status,
      currency: quotation.currency,
      issueDate: quotation.issueDate,
      validUntil: quotation.validUntil,
      currentVersion: quotation.currentVersion,
      customerName: quotation.customerNameSnapshot,
      customerEmail: quotation.customerEmailSnapshot,
      customerPhone: quotation.customerPhoneSnapshot,
      customerAddress: quotation.customerAddressSnapshot,
      subtotal: quotation.subtotal,
      discountType: quotation.discountType,
      discountValue: quotation.discountValue,
      discountAmount: quotation.discountAmount,
      taxAmount: quotation.taxAmount,
      grandTotal: quotation.grandTotal,
      notes: quotation.notes,
      termsAndConditions: quotation.termsAndConditions,
      customFields: quotation.customFields || {},
      sentAt: quotation.sentAt,
      viewedAt: quotation.viewedAt,
      acceptedAt: quotation.acceptedAt,
      rejectedAt: quotation.rejectedAt,
      expiredAt: quotation.expiredAt,
    },
    items: items.map((item) => ({
      itemType: item.itemType,
      name: item.name,
      description: item.description,
      sku: item.sku,
      pricingModel: item.pricingModel || 'PER_UNIT',
      billingPeriod: item.billingPeriod || null,
      durationValue: item.durationValue || null,
      percentageBase: item.percentageBase || null,
      quantity: item.quantity,
      unit: item.unit,
      unitPrice: item.unitPrice,
      discountType: item.discountType,
      discountValue: item.discountValue,
      discountAmount: item.discountAmount,
      taxRate: item.taxRate,
      taxAmount: item.taxAmount,
      lineSubtotal: item.lineSubtotal,
      lineTotal: item.lineTotal,
    })),
    branding: {
      companyName: template?.companyName || workspace.name,
      companyAddress: template?.companyAddress || null,
      companyEmail: template?.companyEmail || null,
      companyPhone: template?.companyPhone || null,
      gstin: template?.gstin || null,
      logoUrl: template?.logoUrl || null,
      primaryColor: template?.primaryColor || '#0f172a',
    },
    acceptance: acceptance
      ? {
          customerName: acceptance.customerName,
          acceptedAt: acceptance.acceptedAt,
          remarks: acceptance.remarks,
        }
      : null,
    rejection: rejection
      ? {
          customerName: rejection.customerName,
          rejectedAt: rejection.rejectedAt,
          reason: rejection.reason,
        }
      : null,
    negotiations: negotiations.map((n) => ({
      id: n.id,
      requestType: n.requestType,
      message: n.message,
      status: n.status,
      resolutionNote: n.resolutionNote,
      submittedAt: n.submittedAt,
      resolvedAt: n.resolvedAt,
    })),
    quotationFields: quotationFields
      .filter((f) => f.isActive !== false && f.visibleInDetails !== false)
      .map((f) => ({
        fieldKey: f.fieldKey,
        label: f.label,
        fieldType: f.fieldType,
      })),
  };
}

export const quotationPortalService = {
  async getPublicQuotation(rawToken, { recordView = true } = {}) {
    const { link, quotation, workspace } = await resolveValidLink(rawToken);

    if (recordView && !['DRAFT', 'CANCELLED', 'EXPIRED'].includes(quotation.status)) {
      const now = new Date();
      const isFirstView = quotation.status === 'SENT' && !quotation.viewedAt;
      const lastViewedMs = link.lastViewedAt ? new Date(link.lastViewedAt).getTime() : 0;
      const shouldLogView = isFirstView || now.getTime() - lastViewedMs >= VIEW_DEDUPE_MS;

      if (shouldLogView) {
        await db.transaction(async (tx) => {
          await quotationLifecycleRepository.touchLinkView(link.id, (link.viewCount || 0) + 1, tx);

          if (isFirstView) {
            await tx
              .update(quotations)
              .set({ status: 'VIEWED', viewedAt: now, updatedAt: now })
              .where(eq(quotations.id, quotation.id));
            quotation.status = 'VIEWED';
            quotation.viewedAt = now;

            await quotationActivityRepository.create(
              {
                workspaceId: quotation.workspaceId,
                quotationId: quotation.id,
                performedBy: quotation.createdBy,
                activityType: 'VIEWED',
                description: `Customer first viewed quotation ${quotation.quotationNumber} (v${quotation.currentVersion})`,
                metadata: { linkId: link.id, firstView: true },
              },
              tx
            );

            await notifyWorkspaceStakeholders(
              {
                quotation,
                type: 'QUOTATION_VIEWED',
                title: `Quotation viewed: ${quotation.quotationNumber}`,
                message: `${quotation.customerNameSnapshot || 'Customer'} opened quotation ${quotation.quotationNumber}.`,
              },
              tx
            );
          } else {
            await quotationActivityRepository.create(
              {
                workspaceId: quotation.workspaceId,
                quotationId: quotation.id,
                performedBy: quotation.createdBy,
                activityType: 'VIEWED',
                description: `Customer revisited quotation ${quotation.quotationNumber} (v${quotation.currentVersion})`,
                metadata: { linkId: link.id, firstView: false },
              },
              tx
            );
          }
        });
      }
    }

    const [items, templates, quotationFields, acceptance, rejection, negotiations] = await Promise.all([
      quotationItemRepository.listForQuotation(quotation.id),
      quotationTemplateRepository.listForWorkspace(quotation.workspaceId),
      crmConfigRepository.listFields(quotation.workspaceId, {
        entityType: 'QUOTATION',
        activeOnly: true,
      }),
      quotationLifecycleRepository.findAcceptanceByQuotation({
        workspaceId: quotation.workspaceId,
        quotationId: quotation.id,
      }),
      quotationLifecycleRepository.findRejectionByQuotation({
        workspaceId: quotation.workspaceId,
        quotationId: quotation.id,
      }),
      quotationLifecycleRepository.listNegotiations({
        workspaceId: quotation.workspaceId,
        quotationId: quotation.id,
      }),
    ]);

    const template =
      (quotation.templateId
        ? templates.find((t) => t.id === quotation.templateId)
        : null) ||
      templates.find((t) => t.isDefault) ||
      templates[0] ||
      null;
    return sanitizePublicPayload({
      quotation,
      items,
      workspace,
      template,
      quotationFields,
      acceptance,
      rejection,
      negotiations,
    });
  },

  async renderPublicPdf(rawToken) {
    const { quotation, workspace } = await resolveValidLink(rawToken);
    const [items, templates, quotationFields] = await Promise.all([
      quotationItemRepository.listForQuotation(quotation.id),
      quotationTemplateRepository.listForWorkspace(quotation.workspaceId),
      crmConfigRepository.listFields(quotation.workspaceId, {
        entityType: 'QUOTATION',
        activeOnly: true,
      }),
    ]);
    const template =
      (quotation.templateId
        ? templates.find((t) => t.id === quotation.templateId)
        : null) ||
      templates.find((t) => t.isDefault) ||
      templates[0] ||
      null;
    const buffer = await quotationPdfService.generateBuffer({
      quotation,
      items,
      workspace,
      template,
      quotationFields,
    });
    return {
      buffer,
      fileName: `${quotation.quotationNumber}.pdf`.replace(/[^a-zA-Z0-9._-]/g, '_'),
    };
  },

  async acceptPublicQuotation(rawToken, { customerName, termsAcknowledged, remarks = null, metadata = {} }) {
    if (!termsAcknowledged) {
      throw new BadRequestError('You must acknowledge the quotation terms before accepting');
    }

    const { quotation } = await resolveValidLink(rawToken);

    if (quotation.status === 'ACCEPTED') {
      throw new ConflictError('This quotation has already been accepted', 'ALREADY_ACCEPTED');
    }
    if (quotation.status === 'EXPIRED') {
      throw new BadRequestError('This quotation has expired and cannot be accepted', undefined, 'QUOTATION_EXPIRED');
    }
    quotationLifecycleService.assertTransition(quotation.status, 'ACCEPTED');

    const now = new Date();
    const acceptance = await db.transaction(async (tx) => {
      const existing = await quotationLifecycleRepository.findAcceptanceByQuotation(
        { workspaceId: quotation.workspaceId, quotationId: quotation.id },
        tx
      );
      if (existing) {
        throw new ConflictError('This quotation has already been accepted', 'ALREADY_ACCEPTED');
      }

      const createdAcceptance = await quotationLifecycleRepository.createAcceptance(
        {
          workspaceId: quotation.workspaceId,
          quotationId: quotation.id,
          quotationVersion: quotation.currentVersion,
          customerName: customerName.trim(),
          acceptedAt: now,
          acceptanceMethod: 'PUBLIC_PORTAL',
          remarks: remarks ? remarks.trim() : null,
          metadata: { ...metadata, termsAcknowledged: true },
        },
        tx
      );

      await tx
        .update(quotations)
        .set({ status: 'ACCEPTED', acceptedAt: now, updatedAt: now })
        .where(eq(quotations.id, quotation.id));

      await quotationActivityRepository.create(
        {
          workspaceId: quotation.workspaceId,
          quotationId: quotation.id,
          performedBy: quotation.createdBy,
          activityType: 'ACCEPTED',
          description: `Quotation accepted by ${customerName.trim()} (v${quotation.currentVersion})`,
          metadata: {
            customerName: customerName.trim(),
            quotationVersion: quotation.currentVersion,
            acceptanceMethod: 'PUBLIC_PORTAL',
          },
        },
        tx
      );

      await notifyWorkspaceStakeholders(
        {
          quotation,
          type: 'QUOTATION_ACCEPTED',
          title: `Quotation accepted: ${quotation.quotationNumber}`,
          message: `${customerName.trim()} accepted quotation ${quotation.quotationNumber}.`,
        },
        tx
      );

      return createdAcceptance;
    });

    return {
      status: 'ACCEPTED',
      acceptance,
    };
  },

  async rejectPublicQuotation(rawToken, { customerName, reason = null, metadata = {} }) {
    const { quotation } = await resolveValidLink(rawToken);

    if (quotation.status === 'REJECTED') {
      throw new ConflictError('This quotation has already been rejected', 'ALREADY_REJECTED');
    }
    quotationLifecycleService.assertTransition(quotation.status, 'REJECTED');

    const now = new Date();
    const rejection = await db.transaction(async (tx) => {
      const existing = await quotationLifecycleRepository.findRejectionByQuotation(
        { workspaceId: quotation.workspaceId, quotationId: quotation.id },
        tx
      );
      if (existing) {
        throw new ConflictError('This quotation has already been rejected', 'ALREADY_REJECTED');
      }

      const createdRejection = await quotationLifecycleRepository.createRejection(
        {
          workspaceId: quotation.workspaceId,
          quotationId: quotation.id,
          quotationVersion: quotation.currentVersion,
          customerName: customerName.trim(),
          reason: reason ? reason.trim() : null,
          rejectedAt: now,
          metadata,
        },
        tx
      );

      await tx
        .update(quotations)
        .set({ status: 'REJECTED', rejectedAt: now, updatedAt: now })
        .where(eq(quotations.id, quotation.id));

      await quotationActivityRepository.create(
        {
          workspaceId: quotation.workspaceId,
          quotationId: quotation.id,
          performedBy: quotation.createdBy,
          activityType: 'REJECTED',
          description: `Quotation rejected by ${customerName.trim()}`,
          metadata: {
            customerName: customerName.trim(),
            reason: reason ? reason.trim() : null,
            quotationVersion: quotation.currentVersion,
          },
        },
        tx
      );

      await notifyWorkspaceStakeholders(
        {
          quotation,
          type: 'QUOTATION_REJECTED',
          title: `Quotation rejected: ${quotation.quotationNumber}`,
          message: `${customerName.trim()} rejected quotation ${quotation.quotationNumber}.`,
        },
        tx
      );

      return createdRejection;
    });

    return {
      status: 'REJECTED',
      rejection,
    };
  },

  async submitPublicNegotiation(rawToken, { customerName = null, requestType, message }) {
    const { quotation } = await resolveValidLink(rawToken);

    if (!['SENT', 'VIEWED', 'NEGOTIATION'].includes(quotation.status)) {
      throw new BadRequestError(
        `Negotiation requests cannot be submitted when quotation is ${quotation.status}`
      );
    }

    const negotiation = await db.transaction(async (tx) => {
      const created = await quotationLifecycleRepository.createNegotiation(
        {
          workspaceId: quotation.workspaceId,
          quotationId: quotation.id,
          quotationVersion: quotation.currentVersion,
          requestType,
          message: message.trim(),
          customerName: customerName ? customerName.trim() : quotation.customerNameSnapshot,
          status: 'OPEN',
        },
        tx
      );

      if (quotation.status !== 'NEGOTIATION') {
        await tx
          .update(quotations)
          .set({ status: 'NEGOTIATION', updatedAt: new Date() })
          .where(eq(quotations.id, quotation.id));
      }

      await quotationActivityRepository.create(
        {
          workspaceId: quotation.workspaceId,
          quotationId: quotation.id,
          performedBy: quotation.createdBy,
          activityType: 'NEGOTIATION_STARTED',
          description: `Customer requested changes (${requestType})`,
          metadata: { negotiationId: created.id, requestType },
        },
        tx
      );

      await notifyWorkspaceStakeholders(
        {
          quotation,
          type: 'QUOTATION_NEGOTIATION',
          title: `Change request on ${quotation.quotationNumber}`,
          message: `${created.customerName || 'Customer'} submitted a ${requestType} request.`,
        },
        tx
      );

      return created;
    });

    return {
      status: 'NEGOTIATION',
      negotiation,
    };
  },
};
