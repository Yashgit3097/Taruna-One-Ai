import { Router } from 'express';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { requireWorkspaceContext } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { quotationTemplateController } from '../controllers/quotationTemplateController.js';
import {
  createQuotationTemplateSchema,
  templateIdParamSchema,
  updateQuotationTemplateSchema,
} from '../validators/quotationValidators.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  requireWorkspaceContext(PERMISSIONS.QUOTATIONS_READ),
  quotationTemplateController.list
);

router.post(
  '/',
  requireWorkspaceContext(PERMISSIONS.QUOTATIONS_TEMPLATES_MANAGE),
  validate({ body: createQuotationTemplateSchema }),
  quotationTemplateController.create
);

router.patch(
  '/:templateId',
  requireWorkspaceContext(PERMISSIONS.QUOTATIONS_TEMPLATES_MANAGE),
  validate({ params: templateIdParamSchema, body: updateQuotationTemplateSchema }),
  quotationTemplateController.update
);

router.delete(
  '/:templateId',
  requireWorkspaceContext(PERMISSIONS.QUOTATIONS_TEMPLATES_MANAGE),
  validate({ params: templateIdParamSchema }),
  quotationTemplateController.remove
);

export const quotationTemplateRoutes = router;
