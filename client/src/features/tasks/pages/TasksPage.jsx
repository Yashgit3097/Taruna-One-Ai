import React, { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Edit2,
  Kanban,
  LayoutList,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { EmptyState } from '../../../components/feedback/EmptyState.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { formatDateTime } from '../../../utils/formatters.js';
import { useCurrentUser } from '../../auth/hooks/useAuth.js';
import { useWorkspaceMembers } from '../../workspaces/hooks/useWorkspaces.js';
import { CompleteTaskModal } from '../components/CompleteTaskModal.jsx';
import { TaskFormModal } from '../components/TaskFormModal.jsx';
import { TasksKanbanBoard } from '../components/TasksKanbanBoard.jsx';
import {
  PRIORITY_TONE,
  STATUS_META,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
} from '../constants/taskOptions.js';
import {
  useDeleteTaskMutation,
  useTasks,
  useUpdateTaskStatusMutation,
} from '../hooks/useTasks.js';

export function TasksPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext();
  const { data: currentUser } = useCurrentUser();
  const permissions = workspace.membership?.permissions || [];
  const role = workspace.membership?.role;

  const canCreate = permissions.includes('tasks.create');
  const canUpdate = permissions.includes('tasks.update');
  const canDelete = permissions.includes('tasks.delete');
  const canChangeStatus = permissions.includes('tasks.change_status');
  const canAssign = permissions.includes('tasks.assign');

  const [viewMode, setViewMode] = useState('list');
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sortBy, setSortBy] = useState('dueAt');
  const [sortOrder, setSortOrder] = useState('asc');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [completingTask, setCompletingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);

  const queryParams = {
    q: searchInput.trim() || undefined,
    status: viewMode === 'list' ? statusFilter || undefined : undefined,
    priority: priorityFilter || undefined,
    taskType: typeFilter || undefined,
    assignedTo: assignedTo || undefined,
    overdue: overdueOnly ? 'true' : undefined,
    sortBy,
    sortOrder,
    page: viewMode === 'kanban' ? 1 : page,
    limit: viewMode === 'kanban' ? 200 : 15,
  };

  const { data, isLoading, error } = useTasks(workspaceId, queryParams);
  const { data: members = [] } = useWorkspaceMembers(workspaceId);
  const statusMutation = useUpdateTaskStatusMutation(workspaceId);
  const deleteMutation = useDeleteTaskMutation(workspaceId);

  const items = data?.items || [];
  const pagination = data?.pagination || { page: 1, total: 0, totalPages: 1 };

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const canManageTask = (task) => {
    if (role !== 'MEMBER') return true;
    return task.createdBy === currentUser?.id || task.assignedTo === currentUser?.id;
  };

  const handleStatusChange = async (taskId, status) => {
    try {
      await statusMutation.mutateAsync({ taskId, status });
    } catch {
      // handled by statusMutation.error
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTask) return;
    try {
      await deleteMutation.mutateAsync(deletingTask.id);
      setDeletingTask(null);
    } catch {
      // handled by deleteMutation.error
    }
  };

  const resetFilters = () => {
    setSearchInput('');
    setStatusFilter('');
    setPriorityFilter('');
    setTypeFilter('');
    setAssignedTo('');
    setOverdueOnly(false);
    setPage(1);
  };

  const hasFilters = Boolean(
    searchInput || statusFilter || priorityFilter || typeFilter || assignedTo || overdueOnly
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tasks</h1>
            <Badge tone="neutral">{pagination.total}</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Organize internal tasks, customer follow-ups, and scheduled reminders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Tasks view mode"
            className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'list'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'kanban'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Kanban
            </button>
            <Link
              to={`/w/${workspaceId}/calendar`}
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <Calendar className="h-3.5 w-3.5" />
              Calendar
            </Link>
          </div>

          {canCreate && (
            <Button
              onClick={() => {
                setEditingTask(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New Task
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              aria-label="Search tasks"
              placeholder="Search task title or description..."
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>

          {viewMode === 'list' && (
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
            >
              <option value="">All statuses</option>
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            <option value="">All priorities</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by task type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            <option value="">All types</option>
            {TASK_TYPES.map((t) => (
              <option key={t} value={t}>
                {t.replace('_', ' ')}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assignee"
            value={assignedTo}
            onChange={(e) => {
              setAssignedTo(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            <option value="">All assignees</option>
            {members.map((m) => (
              <option key={m.user.id} value={m.user.id}>
                {m.user.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => {
                setOverdueOnly(e.target.checked);
                setPage(1);
              }}
              className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
            />
            Overdue tasks only
          </label>

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Clear filters
            </Button>
          )}
        </div>
      </Card>

      {(statusMutation.error || deleteMutation.error) && (
        <Alert variant="error">
          {statusMutation.error?.message || deleteMutation.error?.message}
        </Alert>
      )}

      {isLoading ? (
        <Card className="p-6">
          <Spinner label="Loading tasks..." />
        </Card>
      ) : error ? (
        <Alert variant="error">{error.message}</Alert>
      ) : viewMode === 'kanban' ? (
        <TasksKanbanBoard
          workspaceId={workspaceId}
          tasks={items}
          canChangeStatus={canChangeStatus}
          isUpdating={statusMutation.isPending}
          onStatusChange={handleStatusChange}
        />
      ) : (
        <Card className="overflow-hidden">
          {items.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={CheckSquare}
                title={hasFilters ? 'No matching tasks' : 'No tasks yet'}
                description={
                  hasFilters
                    ? 'Try adjusting your search or filter criteria.'
                    : 'Create your first task or customer follow-up to stay on top of work.'
                }
                action={
                  hasFilters ? (
                    <Button variant="secondary" onClick={resetFilters}>
                      Reset filters
                    </Button>
                  ) : (
                    canCreate && (
                      <Button
                        onClick={() => {
                          setEditingTask(null);
                          setFormOpen(true);
                        }}
                      >
                        <Plus className="h-4 w-4" />
                        New Task
                      </Button>
                    )
                  )
                }
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('title')}
                          className="inline-flex items-center gap-1 hover:text-slate-900"
                        >
                          Task <ArrowUpDown className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-4 py-3">Related To</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Assigned To</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('dueAt')}
                          className="inline-flex items-center gap-1 hover:text-slate-900"
                        >
                          Due Date <ArrowUpDown className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {items.map((task) => {
                      const st = STATUS_META[task.status] || { label: task.status, tone: 'neutral' };
                      const allowed = canManageTask(task);
                      return (
                        <tr key={task.id} className="hover:bg-slate-50/75">
                          <td className="px-4 py-3.5">
                            <Link
                              to={`/w/${workspaceId}/tasks/${task.id}`}
                              className={`font-medium hover:underline ${
                                task.status === 'COMPLETED'
                                  ? 'text-slate-500 line-through'
                                  : 'text-slate-900'
                              }`}
                            >
                              {task.title}
                            </Link>
                            {task.isOverdue && (
                              <span className="ml-2 inline-block rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                                OVERDUE
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                            {task.relatedContact ? (
                              <Link
                                to={`/w/${workspaceId}/contacts/${task.relatedContact.id}`}
                                className="text-xs font-medium text-slate-700 hover:underline"
                              >
                                Contact: {task.relatedContact.fullName}
                              </Link>
                            ) : task.relatedLead ? (
                              <Link
                                to={`/w/${workspaceId}/leads/${task.relatedLead.id}`}
                                className="text-xs font-medium text-slate-700 hover:underline"
                              >
                                Lead: {task.relatedLead.title}
                              </Link>
                            ) : (
                              <span className="text-xs text-slate-400">General</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <Badge tone="neutral">{task.taskType.replace('_', ' ')}</Badge>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                            {task.assignee ? task.assignee.name : 'Unassigned'}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <Badge tone={PRIORITY_TONE[task.priority] || 'neutral'}>
                              {task.priority}
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <Badge tone={st.tone}>{st.label}</Badge>
                          </td>
                          <td
                            className={`px-4 py-3.5 whitespace-nowrap text-xs ${
                              task.isOverdue ? 'font-semibold text-red-600' : 'text-slate-600'
                            }`}
                          >
                            {task.dueAt ? formatDateTime(task.dueAt) : '—'}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1">
                              {allowed && task.status !== 'COMPLETED' && task.status !== 'CANCELLED' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  aria-label={`Complete ${task.title}`}
                                  onClick={() => setCompletingTask(task)}
                                  className="text-emerald-700 hover:bg-emerald-50"
                                >
                                  <CheckCircle2 className="h-4 w-4" />
                                </Button>
                              )}
                              {canUpdate && allowed && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  aria-label={`Edit ${task.title}`}
                                  onClick={() => {
                                    setEditingTask(task);
                                    setFormOpen(true);
                                  }}
                                >
                                  <Edit2 className="h-4 w-4" />
                                </Button>
                              )}
                              {canDelete && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  aria-label={`Delete ${task.title}`}
                                  onClick={() => setDeletingTask(task)}
                                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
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
      )}

      <TaskFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingTask(null);
        }}
        workspaceId={workspaceId}
        task={editingTask}
        members={members}
        canAssign={canAssign}
      />

      <CompleteTaskModal
        open={Boolean(completingTask)}
        onClose={() => setCompletingTask(null)}
        workspaceId={workspaceId}
        task={completingTask}
      />

      <ConfirmDialog
        open={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteMutation.isPending}
        title="Delete task"
        description={`Are you sure you want to delete "${deletingTask?.title}"?`}
      />
    </div>
  );
}
