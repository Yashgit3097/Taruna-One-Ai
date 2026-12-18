import { Router } from 'express';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { requireWorkspaceContext } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { automationController } from '../controllers/automationController.js';
import {
  convertRecommendationSchema,
  createAutomationRuleSchema,
  dismissRecommendationSchema,
  entityIdParamSchema,
  ruleIdParamSchema,
  updateAutomationRuleSchema,
} from '../validators/automationValidators.js';

export const crmIntelligenceRoutes = Router();
crmIntelligenceRoutes.use(authenticate);

crmIntelligenceRoutes.get(
  '/follow-ups/intelligence',
  requireWorkspaceContext(PERMISSIONS.FOLLOW_UPS_READ),
  automationController.getIntelligence
);

crmIntelligenceRoutes.get(
  '/follow-ups/inbox',
  requireWorkspaceContext(PERMISSIONS.FOLLOW_UPS_READ),
  automationController.getInbox
);

crmIntelligenceRoutes.get(
  '/leads/:entityId/intelligence',
  requireWorkspaceContext(PERMISSIONS.LEADS_READ),
  automationController.getLeadIntelligence
);

crmIntelligenceRoutes.get(
  '/contacts/:entityId/intelligence',
  requireWorkspaceContext(PERMISSIONS.CONTACTS_READ),
  automationController.getContactIntelligence
);

crmIntelligenceRoutes.post(
  '/:entityType/:entityId/recommendations/dismiss',
  requireWorkspaceContext(PERMISSIONS.FOLLOW_UPS_READ),
  validate({ params: entityIdParamSchema, body: dismissRecommendationSchema }),
  automationController.dismissRecommendation
);

crmIntelligenceRoutes.post(
  '/:entityType/:entityId/recommendations/convert',
  requireWorkspaceContext(PERMISSIONS.TASKS_CREATE),
  validate({ params: entityIdParamSchema, body: convertRecommendationSchema }),
  automationController.convertRecommendation
);

export const workspaceAutomationRoutes = Router();
workspaceAutomationRoutes.use(authenticate);

workspaceAutomationRoutes.get(
  '/templates',
  requireWorkspaceContext(PERMISSIONS.AUTOMATION_READ),
  automationController.listRuleTemplates
);

workspaceAutomationRoutes.get(
  '/',
  requireWorkspaceContext(PERMISSIONS.AUTOMATION_READ),
  automationController.listRules
);

workspaceAutomationRoutes.post(
  '/',
  requireWorkspaceContext(PERMISSIONS.AUTOMATION_MANAGE),
  validate({ body: createAutomationRuleSchema }),
  automationController.createRule
);

workspaceAutomationRoutes.patch(
  '/:ruleId',
  requireWorkspaceContext(PERMISSIONS.AUTOMATION_MANAGE),
  validate({ params: ruleIdParamSchema, body: updateAutomationRuleSchema }),
  automationController.updateRule
);

workspaceAutomationRoutes.delete(
  '/:ruleId',
  requireWorkspaceContext(PERMISSIONS.AUTOMATION_MANAGE),
  validate({ params: ruleIdParamSchema }),
  automationController.deleteRule
);

workspaceAutomationRoutes.get(
  '/:ruleId/executions',
  requireWorkspaceContext(PERMISSIONS.AUTOMATION_READ),
  validate({ params: ruleIdParamSchema }),
  automationController.listExecutions
);

workspaceAutomationRoutes.post(
  '/run',
  requireWorkspaceContext(PERMISSIONS.AUTOMATION_MANAGE),
  automationController.runAutomationNow
);
