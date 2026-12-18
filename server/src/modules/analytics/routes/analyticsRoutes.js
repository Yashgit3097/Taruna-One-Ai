import { Router } from 'express';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { requireWorkspaceContext } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { analyticsController } from '../controllers/analyticsController.js';
import {
  analyticsQuerySchema,
  createSavedReportSchema,
  customReportConfigSchema,
  reportIdParamSchema,
  updateSavedReportSchema,
} from '../validators/analyticsValidators.js';

export const analyticsRoutes = Router();
analyticsRoutes.use(authenticate);

analyticsRoutes.get(
  '/crm-overview',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_READ),
  validate({ query: analyticsQuerySchema }),
  analyticsController.getCrmOverview
);

analyticsRoutes.get(
  '/leads',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_READ),
  validate({ query: analyticsQuerySchema }),
  analyticsController.getLeadAnalytics
);

analyticsRoutes.get(
  '/customers',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_READ),
  validate({ query: analyticsQuerySchema }),
  analyticsController.getCustomerAnalytics
);

analyticsRoutes.get(
  '/follow-ups',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_READ),
  validate({ query: analyticsQuerySchema }),
  analyticsController.getFollowUpAnalytics
);

analyticsRoutes.get(
  '/quotations',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_READ),
  validate({ query: analyticsQuerySchema }),
  analyticsController.getQuotationAnalytics
);

analyticsRoutes.get(
  '/employees',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_READ),
  validate({ query: analyticsQuerySchema }),
  analyticsController.getEmployeePerformance
);

analyticsRoutes.get(
  '/industry',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_READ),
  analyticsController.getIndustryAnalytics
);

analyticsRoutes.post(
  '/custom-reports/run',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_READ),
  validate({ body: customReportConfigSchema }),
  analyticsController.runCustomReport
);

analyticsRoutes.get(
  '/custom-reports',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_READ),
  analyticsController.listSavedReports
);

analyticsRoutes.post(
  '/custom-reports',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_MANAGE),
  validate({ body: createSavedReportSchema }),
  analyticsController.createSavedReport
);

analyticsRoutes.get(
  '/custom-reports/:reportId',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_READ),
  validate({ params: reportIdParamSchema }),
  analyticsController.getSavedReport
);

analyticsRoutes.patch(
  '/custom-reports/:reportId',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_MANAGE),
  validate({ params: reportIdParamSchema, body: updateSavedReportSchema }),
  analyticsController.updateSavedReport
);

analyticsRoutes.delete(
  '/custom-reports/:reportId',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_MANAGE),
  validate({ params: reportIdParamSchema }),
  analyticsController.deleteSavedReport
);

analyticsRoutes.get(
  '/export',
  requireWorkspaceContext(PERMISSIONS.ANALYTICS_EXPORT),
  analyticsController.exportCsv
);
