import React, { useMemo, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, Plus } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { formatDateTime } from '../../../utils/formatters.js';
import { useWorkspaceMembers } from '../../workspaces/hooks/useWorkspaces.js';
import { RescheduleTaskModal } from '../components/RescheduleTaskModal.jsx';
import { TaskFormModal } from '../components/TaskFormModal.jsx';
import { STATUS_META } from '../constants/taskOptions.js';
import { useTasks } from '../hooks/useTasks.js';

function getDateKeyInTz(iso, timeZone = 'Asia/Kolkata') {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);
    const get = (type) => parts.find((p) => p.type === type)?.value;
    return `${get('year')}-${get('month')}-${get('day')}`;
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function formatDateKey(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function getTaskToneClass(task) {
  if (task.status === 'COMPLETED') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-800 line-through';
  }
  if (task.isOverdue) {
    return 'border-red-200 bg-red-50 text-red-800';
  }
  if (task.taskType === 'MEETING') {
    return 'border-indigo-200 bg-indigo-50 text-indigo-800';
  }
  if (task.taskType === 'FOLLOW_UP' || task.taskType === 'CALL') {
    return 'border-amber-200 bg-amber-50 text-amber-900';
  }
  return 'border-slate-200 bg-slate-100 text-slate-800';
}

export function CalendarPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext();
  const tz = workspace.timezone || 'Asia/Kolkata';
  const permissions = workspace.membership?.permissions || [];
  const canCreate = permissions.includes('tasks.create');
  const canAssign = permissions.includes('tasks.assign');

  const [view, setView] = useState('month'); // month | week | day | agenda
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [formOpen, setFormOpen] = useState(false);
  const [rescheduleTask, setRescheduleTask] = useState(null);

  const { data, isLoading, error } = useTasks(workspaceId, {
    limit: 200,
    sortBy: 'dueAt',
    sortOrder: 'asc',
  });
  const { data: members = [] } = useWorkspaceMembers(workspaceId);

  const tasksWithDue = useMemo(
    () => (data?.items || []).filter((t) => Boolean(t.dueAt)),
    [data]
  );

  const tasksByDate = useMemo(() => {
    const map = {};
    for (const t of tasksWithDue) {
      const key = getDateKeyInTz(t.dueAt, tz);
      if (!key) continue;
      if (!map[key]) map[key] = [];
      map[key].push(t);
    }
    return map;
  }, [tasksWithDue, tz]);

  const moveCursor = (dir) => {
    const next = new Date(cursorDate);
    if (view === 'month') next.setMonth(next.getMonth() + dir);
    else if (view === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setDate(next.getDate() + dir);
    setCursorDate(next);
  };

  const monthDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const start = new Date(year, month, 1 - startOffset);
    const cells = [];
    for (let i = 0; i < 42; i += 1) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      cells.push(d);
    }
    return cells;
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const start = new Date(cursorDate);
    start.setDate(cursorDate.getDate() - cursorDate.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  const [todayKey] = useState(() => formatDateKey(new Date()));
  const cursorKey = formatDateKey(cursorDate);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Calendar</h1>
          <p className="mt-1 text-sm text-slate-600">
            Scheduled tasks and follow-ups ({tz}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
            {['month', 'week', 'day', 'agenda'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
                  view === mode ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {canCreate && (
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="h-4 w-4" />
              New Task
            </Button>
          )}
        </div>
      </div>

      {/* Navigation & Legend */}
      <Card className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => moveCursor(-1)} aria-label="Previous">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setCursorDate(new Date())}>
            Today
          </Button>
          <Button variant="secondary" size="sm" onClick={() => moveCursor(1)} aria-label="Next">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <span className="ml-2 text-sm font-semibold text-slate-900">
            {cursorDate.toLocaleDateString('en-IN', {
              month: 'long',
              year: 'numeric',
              ...(view === 'day' ? { day: 'numeric' } : {}),
            })}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-red-800">Overdue</span>
          <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-900">Follow-up / Call</span>
          <span className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-indigo-800">Meeting</span>
          <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-800">Completed</span>
        </div>
      </Card>

      {isLoading ? (
        <Card className="p-6">
          <Spinner label="Loading schedule..." />
        </Card>
      ) : error ? (
        <Alert variant="error">{error.message}</Alert>
      ) : view === 'month' ? (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
            {monthDays.map((day) => {
              const key = formatDateKey(day);
              const isCurrentMonth = day.getMonth() === cursorDate.getMonth();
              const isToday = key === todayKey;
              const dayTasks = tasksByDate[key] || [];
              return (
                <div
                  key={key}
                  className={`min-h-[104px] p-1.5 ${isCurrentMonth ? 'bg-white' : 'bg-slate-50/70'}`}
                >
                  <div className="mb-1 flex justify-between">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                        isToday
                          ? 'bg-slate-900 text-white'
                          : isCurrentMonth
                            ? 'text-slate-900'
                            : 'text-slate-400'
                      }`}
                    >
                      {day.getDate()}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {dayTasks.slice(0, 3).map((t) => (
                      <Link
                        key={t.id}
                        to={`/w/${workspaceId}/tasks/${t.id}`}
                        className={`block truncate rounded border px-1.5 py-0.5 text-[11px] font-medium hover:opacity-85 ${getTaskToneClass(t)}`}
                      >
                        {t.title}
                      </Link>
                    ))}
                    {dayTasks.length > 3 && (
                      <p className="px-1 text-[10px] font-medium text-slate-500">
                        +{dayTasks.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : view === 'week' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {weekDays.map((day) => {
            const key = formatDateKey(day);
            const dayTasks = tasksByDate[key] || [];
            return (
              <Card key={key} className="p-3">
                <p className="border-b border-slate-200 pb-2 text-xs font-semibold text-slate-900">
                  {day.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                </p>
                <div className="mt-2 space-y-2">
                  {dayTasks.length === 0 ? (
                    <p className="text-xs text-slate-400">No tasks</p>
                  ) : (
                    dayTasks.map((t) => (
                      <Link
                        key={t.id}
                        to={`/w/${workspaceId}/tasks/${t.id}`}
                        className={`block rounded-md border p-2 text-xs font-medium ${getTaskToneClass(t)}`}
                      >
                        {t.title}
                      </Link>
                    ))
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="divide-y divide-slate-200">
          {(view === 'day' ? tasksByDate[cursorKey] || [] : tasksWithDue).length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              <CalendarIcon className="mx-auto mb-2 h-6 w-6 text-slate-400" />
              No scheduled tasks for this view.
            </div>
          ) : (
            (view === 'day' ? tasksByDate[cursorKey] || [] : tasksWithDue).map((t) => (
              <div
                key={t.id}
                className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/w/${workspaceId}/tasks/${t.id}`}
                      className="text-sm font-semibold text-slate-900 hover:underline"
                    >
                      {t.title}
                    </Link>
                    <Badge tone={STATUS_META[t.status]?.tone || 'neutral'}>
                      {STATUS_META[t.status]?.label || t.status}
                    </Badge>
                    {t.isOverdue && <Badge tone="danger">Overdue</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Due {formatDateTime(t.dueAt)} · {t.taskType.replace('_', ' ')} ·{' '}
                    {t.assignee ? t.assignee.name : 'Unassigned'}
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => setRescheduleTask(t)}>
                  <Clock className="h-3.5 w-3.5" />
                  Reschedule
                </Button>
              </div>
            ))
          )}
        </Card>
      )}

      <TaskFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        workspaceId={workspaceId}
        members={members}
        canAssign={canAssign}
      />

      <RescheduleTaskModal
        open={Boolean(rescheduleTask)}
        onClose={() => setRescheduleTask(null)}
        workspaceId={workspaceId}
        task={rescheduleTask}
      />
    </div>
  );
}
