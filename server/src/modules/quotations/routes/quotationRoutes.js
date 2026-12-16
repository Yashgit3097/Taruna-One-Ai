import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { requireWorkspaceContext } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { quotationController } from '../controllers/quotationController.js';
import { quotationDocumentController } from '../controllers/quotationDocumentController.js';
import {
  createQuotationSchema,
  listQuotationsQuerySchema,
  quotationIdParamSchema,
  updateQuotationSchema,
} from '../validators/quotationValidators.js';

const pdfQuerySchema = z.object({
  templateId: z.string().uuid('Invalid template ID').optional(),
  mode: z.enum(['inline', 'attachment']).optional(),
});

const router = Router();
router.use(authenticate);

router.post(
  '/',
  requireWorkspaceContext(PERMISSIONS.QUOTATIONS_CREATE),
  validate({ body: createQuotationSchema }),
  quotationController.create
);

router.get(
  '/',
  requireWorkspaceContext(PERMISSIONS.QUOTATIONS_READ),
  validate({ query: listQuotationsQuerySchema }),
  quotationController.list
);

router.get(
  '/:quotationId',
  validate({ params: quotationIdParamSchema }),
  quotationController.getOne
);

router.patch(
  '/:quotationId',
  validate({ params: quotationIdParamSchema, body: updateQuotationSchema }),
  quotationController.update
);

router.delete(
  '/:quotationId',
  validate({ params: quotationIdParamSchema }),
  quotationController.remove
);

router.get(
  '/:quotationId/activities',
  validate({ params: quotationIdParamSchema }),
  quotationController.listActivities
);

router.get(
  '/:quotationId/versions',
  validate({ params: quotationIdParamSchema }),
  quotationController.listVersions
);

router.get(
  '/:quotationId/pdf',
  validate({ params: quotationIdParamSchema, query: pdfQuerySchema }),
  quotationDocumentController.renderPdf
);

router.get(
  '/:quotationId/documents',
  validate({ params: quotationIdParamSchema }),
  quotationDocumentController.listDocuments
);

export const quotationRoutes = router;
