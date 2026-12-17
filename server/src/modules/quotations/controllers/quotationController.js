import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../../../common/utils/response.js';
import { processExpiredQuotations } from '../services/quotationExpiryService.js';
import { quotationPublicLinkService } from '../services/quotationPublicLinkService.js';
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

  send: asyncHandler(async (req, res) => {
    const result = await quotationService.sendQuotation({
      quotationId: req.params.quotationId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      payload: req.body,
    });
    return sendSuccess(res, result, 'Quotation sent successfully');
  }),

  revise: asyncHandler(async (req, res) => {
    const result = await quotationService.reviseQuotation({
      quotationId: req.params.quotationId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      payload: req.body,
    });
    return sendSuccess(res, result, 'Quotation revised to new draft version');
  }),

  cancel: asyncHandler(async (req, res) => {
    const quotation = await quotationService.cancelQuotation({
      quotationId: req.params.quotationId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      reason: req.body?.reason || null,
    });
    return sendSuccess(res, { quotation }, 'Quotation cancelled');
  }),

  getLifecycle: asyncHandler(async (req, res) => {
    const lifecycle = await quotationService.getLifecycleSummary({
      quotationId: req.params.quotationId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, lifecycle);
  }),

  listPublicLinks: asyncHandler(async (req, res) => {
    const links = await quotationPublicLinkService.listLinks({
      quotationId: req.params.quotationId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, { links });
  }),

  createPublicLink: asyncHandler(async (req, res) => {
    const result = await quotationPublicLinkService.generateLink({
      quotationId: req.params.quotationId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      expiresInDays: req.body?.expiresInDays,
      revokePrevious: req.body?.revokePrevious !== false,
    });
    return sendCreated(res, result, 'Customer portal link generated');
  }),

  revokePublicLink: asyncHandler(async (req, res) => {
    const link = await quotationPublicLinkService.revokeLink({
      quotationId: req.params.quotationId,
      linkId: req.params.linkId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, { link }, 'Customer portal link revoked');
  }),

  respondToNegotiation: asyncHandler(async (req, res) => {
    const negotiation = await quotationService.respondToNegotiation({
      quotationId: req.params.quotationId,
      negotiationId: req.params.negotiationId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      payload: req.body,
    });
    return sendSuccess(res, { negotiation }, 'Negotiation updated');
  }),

  processExpired: asyncHandler(async (_req, res) => {
    const expiredCount = await processExpiredQuotations();
    return sendSuccess(res, { expiredCount }, 'Processed expired quotations');
  }),

  changeTemplate: asyncHandler(async (req, res) => {
    const quotation = await quotationService.changeTemplate({
      quotationId: req.params.quotationId,
      templateId: req.body.templateId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, { quotation }, 'Quotation template updated');
  }),
};
