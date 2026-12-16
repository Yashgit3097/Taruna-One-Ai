import { Router } from 'express';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { requireWorkspaceContext } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { taskController } from '../controllers/taskController.js';
import {
  completeTaskSchema,
  createTaskNoteSchema,
  createTaskSchema,
  listTasksQuerySchema,
  rescheduleTaskSchema,
  taskIdParamSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from '../validators/taskValidators.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  requireWorkspaceContext(PERMISSIONS.TASKS_CREATE),
  validate({ body: createTaskSchema }),
  taskController.create
);

router.get(
  '/',
  requireWorkspaceContext(PERMISSIONS.TASKS_READ),
  validate({ query: listTasksQuerySchema }),
  taskController.list
);

router.get('/:taskId', validate({ params: taskIdParamSchema }), taskController.getOne);

router.patch(
  '/:taskId',
  validate({ params: taskIdParamSchema, body: updateTaskSchema }),
  taskController.update
);

router.patch(
  '/:taskId/status',
  validate({ params: taskIdParamSchema, body: updateTaskStatusSchema }),
  taskController.updateStatus
);

router.post(
  '/:taskId/complete',
  validate({ params: taskIdParamSchema, body: completeTaskSchema }),
  taskController.complete
);

router.patch(
  '/:taskId/reschedule',
  validate({ params: taskIdParamSchema, body: rescheduleTaskSchema }),
  taskController.reschedule
);

router.post(
  '/:taskId/notes',
  validate({ params: taskIdParamSchema, body: createTaskNoteSchema }),
  taskController.addNote
);

router.delete('/:taskId', validate({ params: taskIdParamSchema }), taskController.remove);

export const taskRoutes = router;
