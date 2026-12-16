import { Router } from 'express';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { requireWorkspaceContext } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { quotationController } from '../controllers/quotationController.js';
import {
  createQuotationSchema,
  listQuotationsQuerySchema,
  quotationIdParamSchema,
  updateQuotationSchema,
} from '../validators/quotationValidators.js';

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

export const quotationRoutes = router;
