import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../../../common/utils/response.js';
import { leadService } from '../services/leadService.js';

export const leadController = {
  create: asyncHandler(async (req, res) => {
    const lead = await leadService.createLead({
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
      actorRole: req.membership.role,
      payload: req.body,
    });
    return sendCreated(res, { lead }, 'Lead created successfully');
  }),

  list: asyncHandler(async (req, res) => {
    const result = await leadService.listLeads({
      workspaceId: req.workspace.id,
      query: req.validatedQuery || req.query,
    });
    return sendSuccess(res, result);
  }),

  getOne: asyncHandler(async (req, res) => {
    const result = await leadService.getLead({
      leadId: req.params.leadId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, result);
  }),

  update: asyncHandler(async (req, res) => {
    const lead = await leadService.updateLead({
      leadId: req.params.leadId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      payload: req.body,
    });
    return sendSuccess(res, { lead }, 'Lead updated successfully');
  }),

  updateStatus: asyncHandler(async (req, res) => {
    const lead = await leadService.updateLeadStatus({
      leadId: req.params.leadId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      status: req.body.status,
    });
    return sendSuccess(res, { lead }, 'Lead stage updated');
  }),

  addNote: asyncHandler(async (req, res) => {
    const activity = await leadService.addNote({
      leadId: req.params.leadId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
      note: req.body.note,
    });
    return sendCreated(res, { activity }, 'Note added');
  }),

  remove: asyncHandler(async (req, res) => {
    await leadService.deleteLead({
      leadId: req.params.leadId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.get('x-workspace-id') || null,
    });
    return sendSuccess(res, null, 'Lead deleted');
  }),
};
