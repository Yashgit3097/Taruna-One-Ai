import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendSuccess } from '../../../common/utils/response.js';
import { contactService } from '../../contacts/services/contactService.js';
import { leadService } from '../../leads/services/leadService.js';
import { automationEngineService } from '../services/automationEngineService.js';
import { automationRuleService } from '../services/automationRuleService.js';
import { followUpIntelligenceService } from '../services/followUpIntelligenceService.js';
import { recommendationService } from '../services/recommendationService.js';
import { workflowGraphExecutor } from '../services/workflowGraphExecutor.js';
import { workflowValidationService } from '../services/workflowValidationService.js';

export const automationController = {
  getIntelligence: asyncHandler(async (req, res) => {
    const data = await followUpIntelligenceService.getWorkspaceIntelligence({
      workspace: req.workspace,
    });
    return sendSuccess(res, data);
  }),

  getInbox: asyncHandler(async (req, res) => {
    const data = await followUpIntelligenceService.getFollowUpInbox({
      workspace: req.workspace,
      tab: req.query.tab || 'today',
      search: req.query.search || '',
      priority: req.query.priority || '',
      assignedTo: req.query.assignedTo || '',
      page: req.query.page,
      limit: req.query.limit,
    });
    return sendSuccess(res, data);
  }),

  getLeadIntelligence: asyncHandler(async (req, res) => {
    const leadRes = await leadService.getLead({
      leadId: req.params.entityId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.workspace.id,
    });
    const [priority, recommendations] = await Promise.all([
      followUpIntelligenceService.getLeadPriority({
        workspaceId: req.workspace.id,
        lead: leadRes.lead,
      }),
      recommendationService.getEntityRecommendations({
        workspace: req.workspace,
        entityType: 'LEAD',
        entityId: req.params.entityId,
      }),
    ]);
    return sendSuccess(res, { priority, recommendations });
  }),

  getContactIntelligence: asyncHandler(async (req, res) => {
    const contactRes = await contactService.getContact({
      contactId: req.params.entityId,
      actorUser: req.auth.user,
      headerWorkspaceId: req.workspace.id,
    });
    const [health, recommendations] = await Promise.all([
      followUpIntelligenceService.getContactHealth({
        workspaceId: req.workspace.id,
        contact: contactRes.contact,
      }),
      recommendationService.getEntityRecommendations({
        workspace: req.workspace,
        entityType: 'CONTACT',
        entityId: req.params.entityId,
      }),
    ]);
    return sendSuccess(res, { health, recommendations });
  }),

  dismissRecommendation: asyncHandler(async (req, res) => {
    const record = await recommendationService.dismissRecommendation({
      workspaceId: req.workspace.id,
      entityType: req.params.entityType,
      entityId: req.params.entityId,
      recommendationKey: req.body.recommendationKey,
      actorUser: req.auth.user,
    });
    return sendSuccess(res, { recommendation: record }, 'Recommendation dismissed');
  }),

  convertRecommendation: asyncHandler(async (req, res) => {
    const task = await recommendationService.convertRecommendationToTask({
      workspace: req.workspace,
      entityType: req.params.entityType,
      entityId: req.params.entityId,
      recommendationKey: req.body.recommendationKey,
      title: req.body.title,
      reason: req.body.reason,
      taskType: req.body.taskType,
      priority: req.body.priority,
      dueAt: req.body.dueAt,
      actorUser: req.auth.user,
    });
    return sendSuccess(res, { task }, 'Follow-up task created from recommendation', 201);
  }),

  listRuleTemplates: asyncHandler(async (_req, res) => {
    return sendSuccess(res, { templates: automationRuleService.listTemplates() });
  }),

  listWorkflowTemplates: asyncHandler(async (_req, res) => {
    return sendSuccess(res, { templates: automationRuleService.listWorkflowTemplates() });
  }),

  getRule: asyncHandler(async (req, res) => {
    const rule = await automationRuleService.getRule({
      workspaceId: req.workspace.id,
      ruleId: req.params.ruleId,
    });
    return sendSuccess(res, { rule });
  }),

  validateWorkflow: asyncHandler(async (req, res) => {
    let definition = req.body?.workflowDefinition;
    if (!definition) {
      const rule = await automationRuleService.getRule({
        workspaceId: req.workspace.id,
        ruleId: req.params.ruleId,
      });
      definition = rule.workflowDefinition;
    }
    const validation = await workflowValidationService.validateWorkflow({
      workspaceId: req.workspace.id,
      definition,
    });
    return sendSuccess(res, validation);
  }),

  dryRunWorkflow: asyncHandler(async (req, res) => {
    let definition = req.body?.workflowDefinition;
    if (!definition) {
      const rule = await automationRuleService.getRule({
        workspaceId: req.workspace.id,
        ruleId: req.params.ruleId,
      });
      definition = rule.workflowDefinition;
    }
    const result = await workflowGraphExecutor.dryRunWorkflow({
      workspaceId: req.workspace.id,
      definition,
      entityType: req.body?.entityType || 'LEAD',
      entityId: req.body?.entityId || null,
    });
    return sendSuccess(res, result);
  }),

  publishWorkflow: asyncHandler(async (req, res) => {
    const rule = await automationRuleService.publishWorkflow({
      workspaceId: req.workspace.id,
      ruleId: req.params.ruleId,
      actorUser: req.auth.user,
    });
    return sendSuccess(res, { rule }, 'Workflow published');
  }),

  pauseWorkflow: asyncHandler(async (req, res) => {
    const rule = await automationRuleService.setWorkflowStatus({
      workspaceId: req.workspace.id,
      ruleId: req.params.ruleId,
      actorUser: req.auth.user,
      status: 'PAUSED',
    });
    return sendSuccess(res, { rule }, 'Workflow paused');
  }),

  archiveWorkflow: asyncHandler(async (req, res) => {
    const rule = await automationRuleService.setWorkflowStatus({
      workspaceId: req.workspace.id,
      ruleId: req.params.ruleId,
      actorUser: req.auth.user,
      status: 'ARCHIVED',
    });
    return sendSuccess(res, { rule }, 'Workflow archived');
  }),

  duplicateWorkflow: asyncHandler(async (req, res) => {
    const rule = await automationRuleService.duplicateWorkflow({
      workspaceId: req.workspace.id,
      ruleId: req.params.ruleId,
      actorUser: req.auth.user,
    });
    return sendSuccess(res, { rule }, 'Workflow duplicated', 201);
  }),

  retryExecution: asyncHandler(async (req, res) => {
    const result = await workflowGraphExecutor.retryExecution({
      workspaceId: req.workspace.id,
      executionId: req.params.executionId,
    });
    return sendSuccess(res, result, 'Execution retried');
  }),

  listRules: asyncHandler(async (req, res) => {
    const rules = await automationRuleService.listRules(req.workspace.id);
    return sendSuccess(res, { rules });
  }),

  createRule: asyncHandler(async (req, res) => {
    const rule = await automationRuleService.createRule({
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
      payload: req.body,
    });
    return sendSuccess(res, { rule }, 'Automation rule created', 201);
  }),

  updateRule: asyncHandler(async (req, res) => {
    const rule = await automationRuleService.updateRule({
      workspaceId: req.workspace.id,
      ruleId: req.params.ruleId,
      actorUser: req.auth.user,
      payload: req.body,
    });
    return sendSuccess(res, { rule }, 'Automation rule updated');
  }),

  deleteRule: asyncHandler(async (req, res) => {
    await automationRuleService.deleteRule({
      workspaceId: req.workspace.id,
      ruleId: req.params.ruleId,
    });
    return sendSuccess(res, null, 'Automation rule deleted');
  }),

  listExecutions: asyncHandler(async (req, res) => {
    const executions = await automationRuleService.listExecutions({
      workspaceId: req.workspace.id,
      ruleId: req.params.ruleId,
      limit: req.query.limit,
    });
    return sendSuccess(res, { executions });
  }),

  runAutomationNow: asyncHandler(async (_req, res) => {
    const result = await automationEngineService.runScheduledAutomations();
    return sendSuccess(res, result, 'Scheduled automation pass completed');
  }),
};
