import React, { useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Edit2,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { formatDate, formatDateTime } from '../../../utils/formatters.js';
import { useCurrentUser } from '../../auth/hooks/useAuth.js';
import { useWorkspaceMembers } from '../../workspaces/hooks/useWorkspaces.js';
import { CompleteTaskModal } from '../components/CompleteTaskModal.jsx';
import { RescheduleTaskModal } from '../components/RescheduleTaskModal.jsx';
import { TaskFormModal } from '../components/TaskFormModal.jsx';
import { PRIORITY_TONE, STATUS_META, TASK_STATUSES } from '../constants/taskOptions.js';
import {
  useAddTaskNoteMutation,
  useDeleteTaskMutation,
  useTaskDetail,
  useUpdateTaskStatusMutation,
} from '../hooks/useTasks.js';

export function TaskDetailPage() {
  const { workspaceId, taskId } = useParams();
  const navigate = useNavigate();
  const { workspace } = useOutletContext();
  const { data: currentUser } = useCurrentUser();
  const permissions = workspace.membership?.permissions || [];
  const role = workspace.membership?.role;

  const { data, isLoading, error } = useTaskDetail(workspaceId, taskId);
  const { data: members = [] } = useWorkspaceMembers(workspaceId);
  const statusMutation = useUpdateTaskStatusMutation(workspaceId);
  const addNoteMutation = useAddTaskNoteMutation(workspaceId, taskId);
  const deleteMutation = useDeleteTaskMutation(workspaceId);

  const [editOpen, setEditOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');

  if (isLoading) return <Spinner label="Loading task details..." />;

  if (error || !data?.task) {
    return (
      <div className="space-y-4">
        <Link
          to={`/w/${workspaceId}/tasks`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Tasks
        </Link>
        <Alert variant="error" title="Task not found">
          {error?.message || 'This task does not exist or you do not have access.'}
        </Alert>
      </div>
    );
  }

  const { task, activities = [] } = data;
  const statusMeta = STATUS_META[task.status] || { label: task.status, tone: 'neutral' };
  const canAssign = permissions.includes('tasks.assign');
  const canDelete = permissions.includes('tasks.delete');
  const canManage =
    role !== 'MEMBER' || task.createdBy === currentUser?.id || task.assignedTo === currentUser?.id;

  const handleStatusChange = async (newStatus) => {
    if (newStatus === task.status) return;
    if (newStatus === 'COMPLETED') {
      setCompleteOpen(true);
      return;
    }
    try {
      await statusMutation.mutateAsync({ taskId: task.id, status: newStatus });
    } catch {
      // handled by statusMutation.error
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    try {
      await addNoteMutation.mutateAsync(noteText.trim());
      setNoteText('');
    } catch {
      // handled by mutation.error
    }
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(task.id);
      navigate(`/w/${workspaceId}/tasks`, { replace: true });
    } catch {
      // handled by mutation.error
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to={`/w/${workspaceId}/tasks`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Tasks
      </Link>

      {/* Header */}
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold text-slate-900">{task.title}</h1>
              <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
              <Badge tone={PRIORITY_TONE[task.priority] || 'neutral'}>{task.priority}</Badge>
              <Badge tone="neutral">{task.taskType.replace('_', ' ')}</Badge>
              {task.isOverdue && <Badge tone="danger">Overdue</Badge>}
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Created by {task.creator?.name || 'Unknown'} on {formatDate(task.createdAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManage && task.status !== 'COMPLETED' && task.status !== 'CANCELLED' && (
              <>
                <Button onClick={() => setCompleteOpen(true)}>
                  <CheckCircle2 className="h-4 w-4" />
                  Mark complete
                </Button>
                <Button variant="secondary" onClick={() => setRescheduleOpen(true)}>
                  <Clock className="h-4 w-4" />
                  Reschedule
                </Button>
              </>
            )}
            {canManage && (
              <Button variant="secondary" onClick={() => setEditOpen(true)}>
                <Edit2 className="h-4 w-4" />
                Edit
              </Button>
            )}
            {canManage && task.status !== 'CANCELLED' && task.status !== 'COMPLETED' && (
              <Button
                variant="secondary"
                onClick={() => handleStatusChange('CANCELLED')}
                disabled={statusMutation.isPending}
              >
                <XCircle className="h-4 w-4" />
                Cancel task
              </Button>
            )}
            {canDelete && (
              <Button variant="danger" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>
            )}
          </div>
        </div>

        {/* Status switcher */}
        {canManage && (
          <div className="mt-6 border-t border-slate-200 pt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Task Status
            </p>
            {statusMutation.error && (
              <Alert variant="error" className="mb-3">
                {statusMutation.error.message}
              </Alert>
            )}
            <div className="flex flex-wrap gap-2">
              {TASK_STATUSES.map((st) => {
                const isActive = task.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() => handleStatusChange(st)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {STATUS_META[st].label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Schedule & Related */}
        <div className="space-y-6 lg:col-span-1">
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Schedule &amp; Assignment
            </h2>

            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Assigned To</dt>
                <dd className="font-medium text-slate-900">
                  {task.assignee ? task.assignee.name : 'Unassigned'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-2">
                <dt className="inline-flex items-center gap-1.5 text-slate-500">
                  <Calendar className="h-3.5 w-3.5" /> Due
                </dt>
                <dd className={`text-right ${task.isOverdue ? 'font-semibold text-red-600' : 'text-slate-900'}`}>
                  {task.dueAt ? formatDateTime(task.dueAt) : 'Not scheduled'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-2">
                <dt className="inline-flex items-center gap-1.5 text-slate-500">
                  <Bell className="h-3.5 w-3.5" /> Reminder
                </dt>
                <dd className="text-right text-slate-900">
                  {task.reminderAt ? formatDateTime(task.reminderAt) : 'None'}
                </dd>
              </div>
              {task.completedAt && (
                <div className="flex items-start justify-between gap-2">
                  <dt className="text-slate-500">Completed</dt>
                  <dd className="text-right text-emerald-700">
                    {formatDateTime(task.completedAt)}
                  </dd>
                </div>
              )}
            </dl>

            {(task.relatedContact || task.relatedLead) && (
              <div className="border-t border-slate-200 pt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Related Record
                </p>
                {task.relatedContact && (
                  <Link
                    to={`/w/${workspaceId}/contacts/${task.relatedContact.id}`}
                    className="flex items-center gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50"
                  >
                    <User className="h-4 w-4 text-slate-500" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {task.relatedContact.fullName}
                      </p>
                      <p className="truncate text-xs text-slate-500">Contact</p>
                    </div>
                  </Link>
                )}
                {task.relatedLead && (
                  <Link
                    to={`/w/${workspaceId}/leads/${task.relatedLead.id}`}
                    className="flex items-center gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50"
                  >
                    <User className="h-4 w-4 text-slate-500" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {task.relatedLead.title}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        Lead · {task.relatedLead.status}
                      </p>
                    </div>
                  </Link>
                )}
              </div>
            )}
          </Card>
        </div>

        {/* Right: Description, Completion Outcome, Activity */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Description
            </h2>
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
              {task.description || 'No description provided.'}
            </p>
          </Card>

          {task.status === 'COMPLETED' && (
            <Card className="border-emerald-200 bg-emerald-50/40 p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-emerald-800">
                Completion Outcome
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">
                {task.completionNote || 'Completed without a completion note.'}
              </p>
            </Card>
          )}

          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Activity &amp; Notes
            </h2>

            {canManage && (
              <form onSubmit={handleAddNote} className="space-y-2">
                {addNoteMutation.error && (
                  <Alert variant="error">{addNoteMutation.error.message}</Alert>
                )}
                <textarea
                  rows={2}
                  placeholder="Add a note or progress update..."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    size="sm"
                    loading={addNoteMutation.isPending}
                    disabled={!noteText.trim()}
                  >
                    Add note
                  </Button>
                </div>
              </form>
            )}

            <div className="divide-y divide-slate-200">
              {activities.length === 0 ? (
                <p className="text-sm text-slate-500">No activity recorded yet.</p>
              ) : (
                activities.map((act) => (
                  <div key={act.id} className="py-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-medium text-slate-700">
                        {act.actor?.name} · {act.actionType.replace('_', ' ')}
                      </span>
                      <span>{formatDateTime(act.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-800">{act.summary}</p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      <TaskFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        workspaceId={workspaceId}
        task={task}
        members={members}
        canAssign={canAssign}
      />

      <CompleteTaskModal
        open={completeOpen}
        onClose={() => setCompleteOpen(false)}
        workspaceId={workspaceId}
        task={task}
      />

      <RescheduleTaskModal
        open={rescheduleOpen}
        onClose={() => setRescheduleOpen(false)}
        workspaceId={workspaceId}
        task={task}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleteMutation.isPending}
        title="Delete task"
        description={`Are you sure you want to delete "${task.title}"?`}
      />
    </div>
  );
}
