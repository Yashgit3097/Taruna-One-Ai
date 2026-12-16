import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendSuccess } from '../../../common/utils/response.js';
import { notificationService } from '../services/notificationService.js';

export const notificationController = {
  list: asyncHandler(async (req, res) => {
    const result = await notificationService.list({
      workspaceId: req.workspace.id,
      userId: req.auth.user.id,
      query: req.validatedQuery || req.query,
    });
    return sendSuccess(res, result);
  }),

  unreadCount: asyncHandler(async (req, res) => {
    const result = await notificationService.unreadCount({
      workspaceId: req.workspace.id,
      userId: req.auth.user.id,
    });
    return sendSuccess(res, result);
  }),

  markAsRead: asyncHandler(async (req, res) => {
    const notification = await notificationService.markAsRead({
      notificationId: req.params.notificationId,
      workspaceId: req.workspace.id,
      userId: req.auth.user.id,
    });
    return sendSuccess(res, { notification }, 'Notification marked as read');
  }),

  markAllAsRead: asyncHandler(async (req, res) => {
    await notificationService.markAllAsRead({
      workspaceId: req.workspace.id,
      userId: req.auth.user.id,
    });
    return sendSuccess(res, null, 'All notifications marked as read');
  }),
};
