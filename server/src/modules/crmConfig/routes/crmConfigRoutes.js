import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { requireWorkspaceContext } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { crmConfigController } from '../controllers/crmConfigController.js';
import {
  activityTypeInputSchema,
  approveCrmSetupSchema,
  crmFieldInputSchema,
  generateCrmSetupSchema,
  leadStageInputSchema,
  updateActivityTypeSchema,
  updateCrmFieldSchema,
  updateCrmProfileSchema,
  updateLeadStageSchema,
} from '../validators/crmConfigValidators.js';

const fieldIdParam = z.object({ fieldId: z.string().uuid('Invalid field ID') });
const stageIdParam = z.object({ stageId: z.string().uuid('Invalid stage ID') });
const activityTypeIdParam = z.object({
  activityTypeId: z.string().uuid('Invalid activity type ID'),
});

const router = Router();
router.use(authenticate);

router.get('/crm-config', requireWorkspaceContext(PERMISSIONS.WORKSPACE_READ), crmConfigController.getConfig);
router.get('/crm-profile', requireWorkspaceContext(PERMISSIONS.WORKSPACE_READ), crmConfigController.getProfile);
router.patch(
  '/crm-profile',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ body: updateCrmProfileSchema }),
  crmConfigController.updateProfile
);

router.get(
  '/crm-setup/starters',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_READ),
  crmConfigController.listStarters
);
router.post(
  '/crm-setup/generate',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ body: generateCrmSetupSchema }),
  crmConfigController.generateSetup
);
router.post(
  '/crm-setup/validate',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ body: approveCrmSetupSchema }),
  crmConfigController.validateSetup
);
router.post(
  '/crm-setup/approve',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ body: approveCrmSetupSchema }),
  crmConfigController.approveSetup
);

router.get('/crm-fields', requireWorkspaceContext(PERMISSIONS.WORKSPACE_READ), crmConfigController.listFields);
router.post(
  '/crm-fields',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ body: crmFieldInputSchema }),
  crmConfigController.createField
);
router.patch(
  '/crm-fields/:fieldId',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ params: fieldIdParam, body: updateCrmFieldSchema }),
  crmConfigController.updateField
);
router.delete(
  '/crm-fields/:fieldId',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ params: fieldIdParam }),
  crmConfigController.deleteField
);

router.get('/lead-stages', requireWorkspaceContext(PERMISSIONS.WORKSPACE_READ), crmConfigController.listLeadStages);
router.post(
  '/lead-stages',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ body: leadStageInputSchema }),
  crmConfigController.createLeadStage
);
router.patch(
  '/lead-stages/:stageId',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ params: stageIdParam, body: updateLeadStageSchema }),
  crmConfigController.updateLeadStage
);
router.delete(
  '/lead-stages/:stageId',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ params: stageIdParam }),
  crmConfigController.deleteLeadStage
);

router.get(
  '/activity-types',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_READ),
  crmConfigController.listActivityTypes
);
router.post(
  '/activity-types',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ body: activityTypeInputSchema }),
  crmConfigController.createActivityType
);
router.patch(
  '/activity-types/:activityTypeId',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ params: activityTypeIdParam, body: updateActivityTypeSchema }),
  crmConfigController.updateActivityType
);
router.delete(
  '/activity-types/:activityTypeId',
  requireWorkspaceContext(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ params: activityTypeIdParam }),
  crmConfigController.deleteActivityType
);

export const crmConfigRoutes = router;
