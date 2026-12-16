import { Router } from 'express';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { requireWorkspaceContext } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { contactController } from '../controllers/contactController.js';
import {
  contactIdParamSchema,
  createContactNoteSchema,
  createContactSchema,
  listContactsQuerySchema,
  updateContactSchema,
} from '../validators/contactValidators.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  requireWorkspaceContext(PERMISSIONS.CONTACTS_CREATE),
  validate({ body: createContactSchema }),
  contactController.create
);

router.get(
  '/',
  requireWorkspaceContext(PERMISSIONS.CONTACTS_READ),
  validate({ query: listContactsQuerySchema }),
  contactController.list
);

router.get('/:contactId', validate({ params: contactIdParamSchema }), contactController.getOne);

router.patch(
  '/:contactId',
  validate({ params: contactIdParamSchema, body: updateContactSchema }),
  contactController.update
);

router.post(
  '/:contactId/notes',
  validate({ params: contactIdParamSchema, body: createContactNoteSchema }),
  contactController.addNote
);

router.delete('/:contactId', validate({ params: contactIdParamSchema }), contactController.remove);

export const contactRoutes = router;
