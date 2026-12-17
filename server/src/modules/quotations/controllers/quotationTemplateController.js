import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../../../common/utils/response.js';
import { quotationTemplateService } from '../services/quotationTemplateService.js';

export const quotationTemplateController = {
  list: asyncHandler(async (req, res) => {
    const templates = await quotationTemplateService.list({
      workspaceId: req.workspace.id,
      workspace: req.workspace,
      actorUserId: req.auth.user.id,
      q: req.query.q ? String(req.query.q) : '',
      category: req.query.category ? String(req.query.category) : '',
      activeOnly: req.query.activeOnly === 'true',
    });
    return sendSuccess(res, { templates });
  }),

  create: asyncHandler(async (req, res) => {
    const template = await quotationTemplateService.create({
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
      payload: req.body,
    });
    return sendCreated(res, { template }, 'Quotation template created');
  }),

  update: asyncHandler(async (req, res) => {
    const template = await quotationTemplateService.update({
      templateId: req.params.templateId,
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
      payload: req.body,
    });
    return sendSuccess(res, { template }, 'Quotation template updated');
  }),

  duplicate: asyncHandler(async (req, res) => {
    const template = await quotationTemplateService.duplicate({
      templateId: req.params.templateId,
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
    });
    return sendCreated(res, { template }, 'Quotation template duplicated');
  }),

  previewPdf: asyncHandler(async (req, res) => {
    const { buffer, fileName } = await quotationTemplateService.previewPdf({
      templateId: req.params.templateId,
      workspace: req.workspace,
      quotationId: req.body?.quotationId || null,
      overrideConfig: req.body?.overrideConfig || null,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'private, no-store, no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(buffer);
  }),

  remove: asyncHandler(async (req, res) => {
    await quotationTemplateService.remove({
      templateId: req.params.templateId,
      workspaceId: req.workspace.id,
    });
    return sendSuccess(res, null, 'Quotation template deleted');
  }),
};
