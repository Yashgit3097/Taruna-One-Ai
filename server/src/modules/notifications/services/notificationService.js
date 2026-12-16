import { NotFoundError } from '../../../common/errors/AppError.js';
import { notificationRepository } from '../repositories/notificationRepository.js';

export const notificationService = {
  async list({ workspaceId, userId, query }) {
    return notificationRepository.listForRecipient({
      workspaceId,
      recipientUserId: userId,
      unreadOnly: query.unreadOnly === 'true',
      page: query.page,
      limit: query.limit,
    });
  },

  async unreadCount({ workspaceId, userId }) {
    const count = await notificationRepository.getUnreadCount({
      workspaceId,
      recipientUserId: userId,
    });
    return { unreadCount: count };
  },

  async markAsRead({ notificationId, workspaceId, userId }) {
    const updated = await notificationRepository.markAsRead({
      notificationId,
      workspaceId,
      recipientUserId: userId,
    });
    if (!updated) {
      throw new NotFoundError('Notification not found');
    }
    return updated;
  },

  async markAllAsRead({ workspaceId, userId }) {
    await notificationRepository.markAllAsRead({
      workspaceId,
      recipientUserId: userId,
    });
  },
};
