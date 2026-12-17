import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../../../common/utils/response.js';
import { crmConfigRepository } from '../repositories/crmConfigRepository.js';
import { crmConfigService } from '../services/crmConfigService.js';

export const crmConfigController = {
  getConfig: asyncHandler(async (req, res) => {
    const config = await crmConfigService.getWorkspaceConfig(req.workspace.id);
    return sendSuccess(res, config);
  }),

  getProfile: asyncHandler(async (req, res) => {
    const config = await crmConfigService.getWorkspaceConfig(req.workspace.id);
    return sendSuccess(res, { profile: config.profile, terminology: config.terminology });
  }),

  updateProfile: asyncHandler(async (req, res) => {
    const profile = await crmConfigService.updateProfile({
      workspaceId: req.workspace.id,
      payload: req.body,
    });
    return sendSuccess(res, { profile }, 'CRM profile updated');
  }),

  listStarters: asyncHandler(async (_req, res) => {
    const starters = crmConfigService.listStarterProfiles();
    return sendSuccess(res, { starters });
  }),

  generateSetup: asyncHandler(async (req, res) => {
    const result = await crmConfigService.generateSetupProposal({ input: req.body });
    return sendSuccess(res, result);
  }),

  validateSetup: asyncHandler(async (req, res) => {
    const validated = crmConfigService.validateSetupProposal(req.body);
    return sendSuccess(res, { valid: true, proposal: validated });
  }),

  approveSetup: asyncHandler(async (req, res) => {
    const config = await crmConfigService.approveSetup({
      workspaceId: req.workspace.id,
      proposal: req.body,
    });
    return sendSuccess(res, config, 'CRM configuration approved and activated');
  }),

  listFields: asyncHandler(async (req, res) => {
    const fields = await crmConfigRepository.listFields(req.workspace.id, {
      entityType: req.query.entityType ? String(req.query.entityType) : null,
      activeOnly: req.query.activeOnly === 'true',
    });
    return sendSuccess(res, { fields });
  }),

  createField: asyncHandler(async (req, res) => {
    const field = await crmConfigService.createField({
      workspaceId: req.workspace.id,
      payload: req.body,
    });
    return sendCreated(res, { field }, 'Custom field created');
  }),

  updateField: asyncHandler(async (req, res) => {
    const field = await crmConfigService.updateField({
      workspaceId: req.workspace.id,
      fieldId: req.params.fieldId,
      payload: req.body,
    });
    return sendSuccess(res, { field }, 'Custom field updated');
  }),

  deleteField: asyncHandler(async (req, res) => {
    const result = await crmConfigService.deleteOrArchiveField({
      workspaceId: req.workspace.id,
      fieldId: req.params.fieldId,
    });
    return sendSuccess(
      res,
      result,
      result.archived
        ? `Field archived (${result.affectedCount} existing records preserved)`
        : 'Custom field deleted'
    );
  }),

  listLeadStages: asyncHandler(async (req, res) => {
    const config = await crmConfigService.getWorkspaceConfig(req.workspace.id);
    return sendSuccess(res, { stages: config.leadStages });
  }),

  createLeadStage: asyncHandler(async (req, res) => {
    const stage = await crmConfigService.createLeadStage({
      workspaceId: req.workspace.id,
      payload: req.body,
    });
    return sendCreated(res, { stage }, 'Lead stage created');
  }),

  updateLeadStage: asyncHandler(async (req, res) => {
    const stage = await crmConfigService.updateLeadStage({
      workspaceId: req.workspace.id,
      stageId: req.params.stageId,
      payload: req.body,
    });
    return sendSuccess(res, { stage }, 'Lead stage updated');
  }),

  deleteLeadStage: asyncHandler(async (req, res) => {
    await crmConfigService.deleteLeadStage({
      workspaceId: req.workspace.id,
      stageId: req.params.stageId,
    });
    return sendSuccess(res, null, 'Lead stage deleted');
  }),

  listActivityTypes: asyncHandler(async (req, res) => {
    const config = await crmConfigService.getWorkspaceConfig(req.workspace.id);
    return sendSuccess(res, { activityTypes: config.activityTypes });
  }),

  createActivityType: asyncHandler(async (req, res) => {
    const activityType = await crmConfigService.createActivityType({
      workspaceId: req.workspace.id,
      payload: req.body,
    });
    return sendCreated(res, { activityType }, 'Activity type created');
  }),

  updateActivityType: asyncHandler(async (req, res) => {
    const activityType = await crmConfigService.updateActivityType({
      workspaceId: req.workspace.id,
      activityTypeId: req.params.activityTypeId,
      payload: req.body,
    });
    return sendSuccess(res, { activityType }, 'Activity type updated');
  }),

  deleteActivityType: asyncHandler(async (req, res) => {
    await crmConfigService.deleteActivityType({
      workspaceId: req.workspace.id,
      activityTypeId: req.params.activityTypeId,
    });
    return sendSuccess(res, null, 'Activity type deleted');
  }),
};
