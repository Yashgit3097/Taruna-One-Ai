import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2 } from 'lucide-react';
import { Badge } from '../../../components/ui/Badge.jsx';
import { formatDate } from '../../../utils/formatters.js';
import { KANBAN_STATUSES, PRIORITY_TONE, STATUS_META } from '../constants/taskOptions.js';

export function TasksKanbanBoard({
  workspaceId,
  tasks = [],
  canChangeStatus = false,
  isUpdating = false,
  onStatusChange,
}) {
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  const grouped = KANBAN_STATUSES.reduce((acc, st) => {
    acc[st] = [];
    return acc;
  }, {});

  for (const t of tasks) {
    if (grouped[t.status]) {
      grouped[t.status].push(t);
    }
  }

  const handleDrop = (status) => {
    setDragOverCol(null);
    if (!canChangeStatus || !draggedTaskId) return;
    const target = tasks.find((t) => t.id === draggedTaskId);
    if (target && target.status !== status) {
      onStatusChange(target.id, status);
    }
    setDraggedTaskId(null);
  };

  return (
    <div className="flex gap-4 overflow-x-auto pb-4" role="region" aria-label="Tasks Kanban board">
      {KANBAN_STATUSES.map((status) => {
        const colTasks = grouped[status] || [];
        const meta = STATUS_META[status];
        const isCompleted = status === 'COMPLETED';

        return (
          <div
            key={status}
            onDragOver={(e) => {
              if (!canChangeStatus) return;
              e.preventDefault();
              setDragOverCol(status);
            }}
            onDragLeave={() => setDragOverCol(null)}
            onDrop={() => handleDrop(status)}
            className={`flex w-72 shrink-0 flex-col rounded-xl border transition-colors ${
              dragOverCol === status
                ? 'border-slate-900 bg-slate-100'
                : isCompleted
                  ? 'border-emerald-200 bg-emerald-50/40'
                  : 'border-slate-200 bg-slate-100/60'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 px-3.5 py-3">
              <div className="flex items-center gap-1.5">
                {isCompleted && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                  {meta.label}
                </span>
              </div>
              <Badge tone={meta.tone}>{colTasks.length}</Badge>
            </div>

            <div className="flex-1 space-y-2.5 p-2.5 min-h-[220px]">
              {colTasks.length === 0 ? (
                <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-slate-300/80 text-xs text-slate-400">
                  No tasks in {meta.label.toLowerCase()}
                </div>
              ) : (
                colTasks.map((task) => {
                  const relatedLabel =
                    task.relatedContact?.fullName || task.relatedLead?.title || null;
                  return (
                    <div
                      key={task.id}
                      draggable={canChangeStatus && !isUpdating}
                      onDragStart={() => setDraggedTaskId(task.id)}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setDragOverCol(null);
                      }}
                      className={`rounded-lg border bg-white p-3.5 shadow-2xs transition-shadow hover:shadow-sm ${
                        isCompleted ? 'border-emerald-200 opacity-85' : 'border-slate-200'
                      } ${canChangeStatus ? 'cursor-grab active:cursor-grabbing' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/w/${workspaceId}/tasks/${task.id}`}
                          className={`text-sm font-semibold hover:underline line-clamp-2 ${
                            isCompleted ? 'text-slate-600 line-through' : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </Link>
                        <Badge tone={PRIORITY_TONE[task.priority] || 'neutral'}>
                          {task.priority}
                        </Badge>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge tone="neutral">{task.taskType.replace('_', ' ')}</Badge>
                        {task.isOverdue && <Badge tone="danger">Overdue</Badge>}
                      </div>

                      {relatedLabel && (
                        <p className="mt-2 truncate text-xs text-slate-600">
                          Related: {relatedLabel}
                        </p>
                      )}

                      <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
                        <span className="truncate">
                          {task.assignee ? task.assignee.name : 'Unassigned'}
                        </span>
                        {task.dueAt && (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              task.isOverdue ? 'font-medium text-red-600' : ''
                            }`}
                          >
                            <Calendar className="h-3 w-3" />
                            {formatDate(task.dueAt)}
                          </span>
                        )}
                      </div>

                      {canChangeStatus && (
                        <div className="mt-3 border-t border-slate-100 pt-2">
                          <select
                            aria-label={`Change status for ${task.title}`}
                            value={task.status}
                            disabled={isUpdating}
                            onChange={(e) => onStatusChange(task.id, e.target.value)}
                            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 focus:border-slate-900 focus:outline-none"
                          >
                            {KANBAN_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                Status: {STATUS_META[s].label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
