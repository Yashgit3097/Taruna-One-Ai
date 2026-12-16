import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { EmptyState } from '../../../components/feedback/EmptyState.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { formatDateTime } from '../../../utils/formatters.js';
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotifications,
} from '../hooks/useNotifications.js';

export function NotificationsPage() {
  const { workspaceId } = useParams();
  const navigate = useNavigate();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useNotifications(workspaceId, {
    unreadOnly,
    page,
    limit: 20,
  });
  const markReadMutation = useMarkNotificationReadMutation(workspaceId);
  const markAllMutation = useMarkAllNotificationsReadMutation(workspaceId);

  const items = data?.items || [];
  const pagination = data?.pagination || { page: 1, total: 0, totalPages: 1 };

  const handleOpen = async (notif) => {
    if (!notif.readAt) {
      await markReadMutation.mutateAsync(notif.id);
    }
    if (notif.entityType === 'TASK' && notif.entityId) {
      navigate(`/w/${workspaceId}/tasks/${notif.entityId}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Notifications</h1>
          <p className="mt-1 text-sm text-slate-600">
            Task reminders and follow-up alerts for your workspace.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
            <button
              type="button"
              onClick={() => {
                setUnreadOnly(false);
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                !unreadOnly ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => {
                setUnreadOnly(true);
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                unreadOnly ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Unread
            </button>
          </div>

          <Button
            variant="secondary"
            size="sm"
            loading={markAllMutation.isPending}
            onClick={() => markAllMutation.mutate()}
          >
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <Spinner label="Loading notifications..." />
        ) : error ? (
          <div className="p-5">
            <Alert variant="error">{error.message}</Alert>
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Bell}
              title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
              description="Reminders for your scheduled tasks and follow-ups will appear here."
            />
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-200">
              {items.map((notif) => (
                <div
                  key={notif.id}
                  className={`flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center ${
                    !notif.readAt ? 'bg-slate-50/80' : 'bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpen(notif)}
                    className="flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900 hover:underline">
                        {notif.title}
                      </p>
                      {!notif.readAt && <Badge tone="brand">Unread</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{notif.message}</p>
                    <p className="mt-1 text-xs text-slate-400">{formatDateTime(notif.createdAt)}</p>
                  </button>

                  {!notif.readAt && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={markReadMutation.isPending}
                      onClick={() => markReadMutation.mutate(notif.id)}
                    >
                      <Check className="h-4 w-4" />
                      Mark read
                    </Button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
