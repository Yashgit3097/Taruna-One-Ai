import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { formatDateTime } from '../../../utils/formatters.js';
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotifications,
  useUnreadNotificationCount,
} from '../hooks/useNotifications.js';

export function NotificationBell({ workspaceId }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const { data: unreadCount = 0 } = useUnreadNotificationCount(workspaceId);
  const { data, isLoading } = useNotifications(workspaceId, { limit: 8 }, open);
  const markReadMutation = useMarkNotificationReadMutation(workspaceId);
  const markAllMutation = useMarkAllNotificationsReadMutation(workspaceId);

  const items = data?.items || [];

  const handleNotificationClick = async (notif) => {
    if (!notif.readAt) {
      await markReadMutation.mutateAsync(notif.id);
    }
    setOpen(false);
    if (notif.entityType === 'TASK' && notif.entityId) {
      navigate(`/w/${workspaceId}/tasks/${notif.entityId}`);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label="Notifications"
        className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] font-semibold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-xl sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <span className="text-sm font-semibold text-slate-900">Notifications</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                disabled={markAllMutation.isPending}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {isLoading ? (
              <p className="p-4 text-center text-xs text-slate-500">Loading notifications...</p>
            ) : items.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                You are all caught up. No notifications yet.
              </p>
            ) : (
              items.map((notif) => (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => handleNotificationClick(notif)}
                  className={`block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                    !notif.readAt ? 'bg-slate-50/90' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900">{notif.title}</p>
                    {!notif.readAt && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-slate-900" />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{notif.message}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {formatDateTime(notif.createdAt)}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="border-t border-slate-200 px-4 py-2.5 text-center">
            <Link
              to={`/w/${workspaceId}/notifications`}
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-slate-700 hover:text-slate-900 hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
