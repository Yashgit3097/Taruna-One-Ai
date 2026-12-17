import { db } from '../../../database/db.js';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { NotFoundError } from '../../../common/errors/AppError.js';
import { assertWorkspaceAccess } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { crmConfigRepository } from '../../crmConfig/repositories/crmConfigRepository.js';
import { quotationActivityRepository } from '../repositories/quotationActivityRepository.js';
import { quotationDocumentRepository } from '../repositories/quotationDocumentRepository.js';
import { quotationItemRepository } from '../repositories/quotationItemRepository.js';
import { quotationRepository } from '../repositories/quotationRepository.js';
import { quotationTemplateRepository } from '../repositories/quotationTemplateRepository.js';
import { quotationPdfService } from './quotationPdfService.js';

function sanitizeFileName(name) {
  return String(name || 'quotation.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
}

export const quotationDocumentService = {
  /**
   * Generates an in-memory PDF Buffer for an authorized quotation and records
   * generation history metadata without persisting any PDF binary to disk or DB.
   */
  async renderPdfBuffer({ quotationId, templateId = null, actorUser, headerWorkspaceId }) {
    const record = await quotationRepository.findByIdWithRelations(quotationId);
    if (!record) {
      throw new NotFoundError('Quotation not found');
    }

    const quotation = {
      ...record.quotation,
      creator: record.creator,
      assignee: record.assignee,
    };

    const access = await assertWorkspaceAccess({
      workspaceId: quotation.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_READ,
      headerWorkspaceId,
    });

    const [items, quotationFields] = await Promise.all([
      quotationItemRepository.listForQuotation(quotationId),
      crmConfigRepository.listFields(quotation.workspaceId, {
        entityType: 'QUOTATION',
        activeOnly: true,
      }),
    ]);

    let template = null;
    const targetTemplateId = templateId || quotation.templateId || null;
    if (targetTemplateId) {
      template = await quotationTemplateRepository.findById(targetTemplateId, quotation.workspaceId);
      if (!template) {
        throw new NotFoundError('Quotation template not found');
      }
    } else {
      const templates = await quotationTemplateRepository.listForWorkspace(quotation.workspaceId);
      template = templates.find((t) => t.isDefault && t.isActive !== false) || templates[0] || null;
    }

    const pdfBuffer = await quotationPdfService.generateBuffer({
      quotation,
      items,
      workspace: access.workspace,
      template,
      quotationFields,
    });

    const fileName = sanitizeFileName(`${quotation.quotationNumber}.pdf`);

    const historyEntry = await db.transaction(async (tx) => {
      const documentVersion = await quotationDocumentRepository.getNextDocumentVersion(
        quotation.id,
        tx
      );
      const docRow = await quotationDocumentRepository.create(
        {
          workspaceId: quotation.workspaceId,
          quotationId: quotation.id,
          templateId: template?.id || null,
          fileName,
          storageKey: null,
          mimeType: 'application/pdf',
          fileSize: pdfBuffer.length,
          documentVersion,
          generatedBy: actorUser.id,
        },
        tx
      );

      await quotationActivityRepository.create(
        {
          workspaceId: quotation.workspaceId,
          quotationId: quotation.id,
          performedBy: actorUser.id,
          activityType: 'UPDATED',
          description: `Generated PDF (${template?.name || 'Workspace Default'})`,
          metadata: {
            documentId: docRow.id,
            documentVersion,
            templateId: template?.id || null,
          },
        },
        tx
      );

      return docRow;
    });

    return {
      buffer: pdfBuffer,
      fileName,
      quotation,
      template,
      historyEntry,
    };
  },

  async listDocuments({ quotationId, actorUser, headerWorkspaceId }) {
    const quotation = await quotationRepository.findByIdRaw(quotationId);
    if (!quotation) {
      throw new NotFoundError('Quotation not found');
    }

    await assertWorkspaceAccess({
      workspaceId: quotation.workspaceId,
      userId: actorUser.id,
      permission: PERMISSIONS.QUOTATIONS_READ,
      headerWorkspaceId,
    });

    return quotationDocumentRepository.listForQuotation({
      workspaceId: quotation.workspaceId,
      quotationId,
    });
  },
};
