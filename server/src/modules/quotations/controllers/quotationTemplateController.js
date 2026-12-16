import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../../../common/utils/response.js';
import { quotationTemplateService } from '../services/quotationTemplateService.js';

export const quotationTemplateController = {
  list: asyncHandler(async (req, res) => {
    const templates = await quotationTemplateService.list({ workspaceId: req.workspace.id });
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
      payload: req.body,
    });
    return sendSuccess(res, { template }, 'Quotation template updated');
  }),

  remove: asyncHandler(async (req, res) => {
    await quotationTemplateService.remove({
      templateId: req.params.templateId,
      workspaceId: req.workspace.id,
    });
    return sendSuccess(res, null, 'Quotation template deleted');
  }),
};
