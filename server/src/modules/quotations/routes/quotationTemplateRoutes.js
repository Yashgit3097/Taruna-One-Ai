import { Router } from 'express';
import { z } from 'zod';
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

const previewPdfBodySchema = z
  .object({
    quotationId: z.string().uuid().optional().nullable(),
    overrideConfig: updateQuotationTemplateSchema.optional(),
  })
  .optional();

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

router.post(
  '/:templateId/duplicate',
  requireWorkspaceContext(PERMISSIONS.QUOTATIONS_TEMPLATES_MANAGE),
  validate({ params: templateIdParamSchema }),
  quotationTemplateController.duplicate
);

router.post(
  '/:templateId/preview-pdf',
  requireWorkspaceContext(PERMISSIONS.QUOTATIONS_READ),
  validate({ params: templateIdParamSchema, body: previewPdfBodySchema }),
  quotationTemplateController.previewPdf
);

router.delete(
  '/:templateId',
  requireWorkspaceContext(PERMISSIONS.QUOTATIONS_TEMPLATES_MANAGE),
  validate({ params: templateIdParamSchema }),
  quotationTemplateController.remove
);

export const quotationTemplateRoutes = router;
