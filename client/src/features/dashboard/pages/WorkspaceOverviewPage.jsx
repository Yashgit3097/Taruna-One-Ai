import React, { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Contact,
  Kanban,
  Plus,
} from 'lucide-react';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { formatDateTime } from '../../../utils/formatters.js';
import { TaskFormModal } from '../../tasks/components/TaskFormModal.jsx';
import { STATUS_META } from '../../tasks/constants/taskOptions.js';
import { useTasks } from '../../tasks/hooks/useTasks.js';
import { useWorkspaceIntelligence } from '../../automation/hooks/useAutomation.js';
import { useWorkspaceMembers } from '../../workspaces/hooks/useWorkspaces.js';

export function WorkspaceOverviewPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext();
  const permissions = workspace.membership?.permissions || [];
  const canReadContacts = permissions.includes('contacts.read');
  const canReadLeads = permissions.includes('leads.read');
  const canReadTasks = permissions.includes('tasks.read');
  const canCreateTask = permissions.includes('tasks.create');
  const canAssignTask = permissions.includes('tasks.assign');
  const canReadFollowUps = permissions.includes('follow_ups.read');

  const [quickTaskOpen, setQuickTaskOpen] = useState(false);

  const { data: intel } = useWorkspaceIntelligence(workspaceId, canReadFollowUps);

  const { data: tasksData } = useTasks(
    workspaceId,
    canReadTasks
      ? { includeSummary: 'true', limit: 10, sortBy: 'dueAt', sortOrder: 'asc' }
      : {}
  );
  const { data: completedData } = useTasks(
    workspaceId,
    canReadTasks
      ? { status: 'COMPLETED', limit: 5, sortBy: 'createdAt', sortOrder: 'desc' }
      : {}
  );
  const { data: members = [] } = useWorkspaceMembers(workspaceId);

  const summary = tasksData?.summary || {
    myOpen: 0,
    dueToday: 0,
    overdue: 0,
    completedThisWeek: 0,
  };
  const upcomingTasks = (tasksData?.items || []).filter(
    (t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED'
  );
  const completedTasks = completedData?.items || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {workspace.name}
            </h1>
            <Badge tone="brand">{workspace.membership?.role}</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {workspace.businessType || 'Business Workspace'} · {workspace.timezone} ·{' '}
            {workspace.currency}
          </p>
        </div>

        {canCreateTask && (
          <Button onClick={() => setQuickTaskOpen(true)}>
            <Plus className="h-4 w-4" />
            Quick Create Task
          </Button>
        )}
      </div>

      {/* Task Summary Cards */}
      {canReadTasks && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">My Open Tasks</span>
              <CheckSquare className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{summary.myOpen}</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Due Today</span>
              <Calendar className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{summary.dueToday}</p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Overdue Tasks</span>
              <AlertTriangle className="h-4 w-4 text-red-500" />
            </div>
            <p className={`mt-2 text-2xl font-semibold ${summary.overdue > 0 ? 'text-red-600' : 'text-slate-900'}`}>
              {summary.overdue}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Completed This Week</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {summary.completedThisWeek}
            </p>
          </Card>
        </div>
      )}

      {/* Upcoming & Completed Tasks */}
      {canReadTasks && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Upcoming Tasks</h2>
              <Link
                to={`/w/${workspaceId}/tasks`}
                className="text-xs font-medium text-slate-700 hover:underline"
              >
                View all
              </Link>
            </div>
            {upcomingTasks.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No upcoming open tasks.</p>
            ) : (
              <div className="mt-3 divide-y divide-slate-200">
                {upcomingTasks.slice(0, 5).map((t) => (
                  <Link
                    key={t.id}
                    to={`/w/${workspaceId}/tasks/${t.id}`}
                    className="flex items-center justify-between py-2.5 hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{t.title}</p>
                      <p className="text-xs text-slate-500">
                        {t.dueAt ? formatDateTime(t.dueAt) : 'No due date'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {t.isOverdue && <Badge tone="danger">Overdue</Badge>}
                      <Badge tone={STATUS_META[t.status]?.tone || 'neutral'}>
                        {STATUS_META[t.status]?.label || t.status}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Recent Completed Tasks</h2>
              <Link
                to={`/w/${workspaceId}/calendar`}
                className="text-xs font-medium text-slate-700 hover:underline"
              >
                Open calendar
              </Link>
            </div>
            {completedTasks.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No completed tasks yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-slate-200">
                {completedTasks.map((t) => (
                  <Link
                    key={t.id}
                    to={`/w/${workspaceId}/tasks/${t.id}`}
                    className="block py-2.5 hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                  >
                    <p className="truncate text-sm font-medium text-slate-700 line-through">
                      {t.title}
                    </p>
                    {t.completionNote && (
                      <p className="mt-0.5 truncate text-xs text-slate-500">{t.completionNote}</p>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Quick Links */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {canReadContacts && (
          <Card className="p-5">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-slate-100 p-2.5 text-slate-700">
                <Contact className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h2 className="text-base font-semibold text-slate-900">Contacts</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Organize client people, companies, and follow-up history.
                </p>
                <div className="mt-4">
                  <Link to={`/w/${workspaceId}/contacts`}>
                    <Button variant="secondary" size="sm">
                      Open contacts
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </Card>
        )}

        {canReadLeads && (
          <Card className="p-5">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-slate-100 p-2.5 text-slate-700">
                <Kanban className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h2 className="text-base font-semibold text-slate-900">Leads Pipeline</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Track sales opportunities across stages from New to Won.
                </p>
                <div className="mt-4">
                  <Link to={`/w/${workspaceId}/leads`}>
                    <Button variant="secondary" size="sm">
                      Open leads
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* CRM Follow-up Intelligence */}
      {canReadFollowUps && intel && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                CRM Follow-up Intelligence
              </h2>
              <p className="text-xs text-slate-500">
                Leads needing attention, stale opportunities, and quotations awaiting customer response.
              </p>
            </div>
            <Link to={`/w/${workspaceId}/follow-ups`}>
              <Button variant="secondary" size="sm">
                Open Follow-up Inbox
              </Button>
            </Link>
            <Link to={`/w/${workspaceId}/analytics`}>
              <Button variant="secondary" size="sm">
                View CRM Analytics
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-xs text-slate-500">Follow-ups Today</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">{intel.counts?.today ?? 0}</p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-xs text-slate-500">Overdue</p>
              <p className="mt-1 text-xl font-semibold text-red-600">{intel.counts?.overdue ?? 0}</p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-xs text-slate-500">Stale Leads</p>
              <p className="mt-1 text-xl font-semibold text-amber-600">{intel.counts?.staleLeads ?? 0}</p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-xs text-slate-500">Awaiting Quote Reply</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">{intel.counts?.awaitingQuotations ?? 0}</p>
            </div>
          </div>

          {intel.prioritizedLeads?.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Top Prioritized Leads
              </p>
              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                {intel.prioritizedLeads.slice(0, 4).map((l) => (
                  <Link
                    key={l.id}
                    to={`/w/${workspaceId}/leads/${l.id}`}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{l.title}</p>
                      <p className="text-slate-500 truncate">{l.reasons?.[0]}</p>
                    </div>
                    <Badge tone={l.category === 'HIGH' ? 'danger' : l.category === 'MEDIUM' ? 'warning' : 'neutral'}>
                      {l.category} ({l.score})
                    </Badge>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      <TaskFormModal
        open={quickTaskOpen}
        onClose={() => setQuickTaskOpen(false)}
        workspaceId={workspaceId}
        members={members}
        canAssign={canAssignTask}
      />
    </div>
  );
}
