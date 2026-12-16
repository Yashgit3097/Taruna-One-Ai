import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationService } from '../services/notificationService.js';

export const notificationKeys = {
  all: (workspaceId) => ['notifications', workspaceId],
  list: (workspaceId, params) => ['notifications', workspaceId, 'list', params],
  unreadCount: (workspaceId) => ['notifications', workspaceId, 'unread-count'],
};

export function useNotifications(workspaceId, params = {}, enabled = true) {
  return useQuery({
    queryKey: notificationKeys.list(workspaceId, params),
    queryFn: () => notificationService.list(workspaceId, params),
    enabled: Boolean(workspaceId) && enabled,
  });
}

export function useUnreadNotificationCount(workspaceId, enabled = true) {
  return useQuery({
    queryKey: notificationKeys.unreadCount(workspaceId),
    queryFn: () => notificationService.unreadCount(workspaceId),
    enabled: Boolean(workspaceId) && enabled,
    refetchInterval: 30_000,
  });
}

export function useMarkNotificationReadMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (notificationId) => notificationService.markAsRead(workspaceId, notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all(workspaceId) });
    },
  });
}

export function useMarkAllNotificationsReadMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationService.markAllAsRead(workspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all(workspaceId) });
    },
  });
}
