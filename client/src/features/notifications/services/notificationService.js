import { apiClient } from '../../../api/apiClient.js';

export const notificationService = {
  async list(workspaceId, { unreadOnly = false, page = 1, limit = 25 } = {}) {
    const qs = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      ...(unreadOnly ? { unreadOnly: 'true' } : {}),
    });
    const res = await apiClient.get(`/notifications?${qs.toString()}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async unreadCount(workspaceId) {
    const res = await apiClient.get('/notifications/unread-count', {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.unreadCount;
  },

  async markAsRead(workspaceId, notificationId) {
    const res = await apiClient.patch(
      `/notifications/${notificationId}/read`,
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.notification;
  },

  async markAllAsRead(workspaceId) {
    await apiClient.patch(
      '/notifications/read-all',
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
  },
};
