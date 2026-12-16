import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../../../common/utils/response.js';
import { quotationService } from '../services/quotationService.js';

export const quotationController = {
  create: asyncHandler(async (req, res) => {
    const result = await quotationService.createQuotation({
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
      actorRole: req.membership.role,
      payload: req.body,
    });
    return sendCreated(res, result, 'Quotation created successfully');
  }),

  list: asyncHandler(async (req, res) => {
    const result = await quotationService.listQuotations({
      workspaceId: req.workspace.id,
      query: req.validatedQuery || req.query,
    });
    return sendSuccess(res, result);
  }),

  getOne: asyncHandler(async (req, res) => {
    const result = await quotationService.getQuotation({
      quotationId: req.params.quotationId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, result);
  }),

  update: asyncHandler(async (req, res) => {
    const result = await quotationService.updateQuotation({
      quotationId: req.params.quotationId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      payload: req.body,
    });
    return sendSuccess(res, result, 'Quotation updated successfully');
  }),

  remove: asyncHandler(async (req, res) => {
    await quotationService.deleteQuotation({
      quotationId: req.params.quotationId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, null, 'Quotation deleted');
  }),

  listActivities: asyncHandler(async (req, res) => {
    const page = Number(req.query.page || 1);
    const limit = Math.min(100, Number(req.query.limit || 50));
    const result = await quotationService.listActivities({
      quotationId: req.params.quotationId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      page,
      limit,
    });
    return sendSuccess(res, result);
  }),

  listVersions: asyncHandler(async (req, res) => {
    const versions = await quotationService.listVersions({
      quotationId: req.params.quotationId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, { versions });
  }),
};
