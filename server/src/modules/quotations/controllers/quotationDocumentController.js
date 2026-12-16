import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendSuccess } from '../../../common/utils/response.js';
import { quotationDocumentService } from '../services/quotationDocumentService.js';

export const quotationDocumentController = {
  renderPdf: asyncHandler(async (req, res) => {
    const templateId = req.query.templateId ? String(req.query.templateId) : null;
    const mode = req.query.mode === 'inline' ? 'inline' : 'attachment';

    const { buffer, fileName } = await quotationDocumentService.renderPdfBuffer({
      quotationId: req.params.quotationId,
      templateId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${mode}; filename="${fileName}"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    return res.status(200).send(buffer);
  }),

  listDocuments: asyncHandler(async (req, res) => {
    const documents = await quotationDocumentService.listDocuments({
      quotationId: req.params.quotationId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, { documents });
  }),
};
