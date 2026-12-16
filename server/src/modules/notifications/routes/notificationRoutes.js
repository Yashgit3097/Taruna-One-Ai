import { Router } from 'express';
import { z } from 'zod';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { requireWorkspaceContext } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { notificationController } from '../controllers/notificationController.js';

const listNotificationsQuerySchema = z.object({
  workspaceId: z.string().uuid().optional(),
  unreadOnly: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const notificationIdParamSchema = z.object({
  notificationId: z.string().uuid('Invalid notification ID'),
});

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requireWorkspaceContext(PERMISSIONS.NOTIFICATIONS_READ),
  validate({ query: listNotificationsQuerySchema }),
  notificationController.list
);

router.get(
  '/unread-count',
  requireWorkspaceContext(PERMISSIONS.NOTIFICATIONS_READ),
  notificationController.unreadCount
);

router.patch(
  '/read-all',
  requireWorkspaceContext(PERMISSIONS.NOTIFICATIONS_UPDATE),
  notificationController.markAllAsRead
);

router.patch(
  '/:notificationId/read',
  requireWorkspaceContext(PERMISSIONS.NOTIFICATIONS_UPDATE),
  validate({ params: notificationIdParamSchema }),
  notificationController.markAsRead
);

export const notificationRoutes = router;
