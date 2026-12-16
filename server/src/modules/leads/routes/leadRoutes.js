import { Router } from 'express';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { requireWorkspaceContext } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { leadController } from '../controllers/leadController.js';
import {
  createLeadNoteSchema,
  createLeadSchema,
  leadIdParamSchema,
  listLeadsQuerySchema,
  updateLeadSchema,
  updateLeadStatusSchema,
} from '../validators/leadValidators.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  requireWorkspaceContext(PERMISSIONS.LEADS_CREATE),
  validate({ body: createLeadSchema }),
  leadController.create
);

router.get(
  '/',
  requireWorkspaceContext(PERMISSIONS.LEADS_READ),
  validate({ query: listLeadsQuerySchema }),
  leadController.list
);

router.get('/:leadId', validate({ params: leadIdParamSchema }), leadController.getOne);

router.patch(
  '/:leadId',
  validate({ params: leadIdParamSchema, body: updateLeadSchema }),
  leadController.update
);

router.patch(
  '/:leadId/status',
  validate({ params: leadIdParamSchema, body: updateLeadStatusSchema }),
  leadController.updateStatus
);

router.post(
  '/:leadId/notes',
  validate({ params: leadIdParamSchema, body: createLeadNoteSchema }),
  leadController.addNote
);

router.delete('/:leadId', validate({ params: leadIdParamSchema }), leadController.remove);

export const leadRoutes = router;
