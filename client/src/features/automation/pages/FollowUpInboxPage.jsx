import React, { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  Search,
  UserCheck,
} from 'lucide-react';
import { EmptyState } from '../../../components/feedback/EmptyState.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { formatDateTime } from '../../../utils/formatters.js';
import { useCompleteTaskMutation } from '../../tasks/hooks/useTasks.js';
import { useFollowUpInbox } from '../hooks/useAutomation.js';

const TABS = [
  { key: 'today', label: 'Today' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'stale', label: 'Stale Leads' },
  { key: 'awaiting', label: 'Awaiting Response' },
  { key: 'completed', label: 'Completed' },
];

export function FollowUpInboxPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext() || {};
  const permissions = workspace?.membership?.permissions || [];
  const canComplete = permissions.includes('tasks.complete');

  const [tab, setTab] = useState('today');
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useFollowUpInbox(workspaceId, {
    tab,
    search,
    priority,
    page,
    limit: 20,
  });

  const completeMutation = useCompleteTaskMutation(workspaceId);
  const counts = data?.counts || {};
  const items = data?.items || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  const countForTab = (key) => {
    if (key === 'today') return counts.today ?? 0;
    if (key === 'overdue') return counts.overdue ?? 0;
    if (key === 'upcoming') return counts.upcoming ?? 0;
    if (key === 'stale') return counts.staleLeads ?? 0;
    if (key === 'awaiting') return counts.awaitingQuotations ?? 0;
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Follow-up Inbox</h1>
          <p className="mt-1 text-sm text-slate-600">
            Actionable customer follow-ups, overdue commitments, stale leads, and pending quotations.
          </p>
        </div>
        <Link to={`/w/${workspaceId}/tasks`}>
          <Button variant="secondary">Open All Tasks</Button>
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {TABS.map((t) => {
          const active = tab === t.key;
          const cnt = countForTab(t.key);
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t.label}
              {cnt !== null && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {cnt}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search customer, lead, task, or quotation..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>

        <select
          value={priority}
          onChange={(e) => {
            setPriority(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          <option value="">All Priorities</option>
          <option value="URGENT">Urgent</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="Nothing pending in this view"
          description="All follow-up items in this category are up to date."
        />
      ) : (
        <Card className="divide-y divide-slate-200 overflow-hidden">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {tab === 'overdue' && <AlertTriangle className="h-4 w-4 text-red-600" />}
                  {tab === 'awaiting' && <FileText className="h-4 w-4 text-slate-700" />}
                  {tab === 'stale' && <UserCheck className="h-4 w-4 text-amber-600" />}
                  {(tab === 'today' || tab === 'upcoming') && (
                    <Clock className="h-4 w-4 text-slate-500" />
                  )}
                  {tab === 'completed' && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}

                  <span className="font-semibold text-sm text-slate-900 truncate">
                    {item.title || item.quotationNumber}
                  </span>

                  {(item.priority || item.category) && (
                    <Badge
                      tone={
                        (item.priority || item.category) === 'HIGH' ||
                        (item.priority || item.category) === 'URGENT'
                          ? 'danger'
                          : 'neutral'
                      }
                    >
                      {item.priority || item.category}
                    </Badge>
                  )}

                  {item.daysOverdue ? (
                    <Badge tone="danger">{item.daysOverdue}d overdue</Badge>
                  ) : null}
                  {item.daysSinceInteraction !== undefined ? (
                    <Badge tone="warning">{item.daysSinceInteraction}d inactive</Badge>
                  ) : null}
                  {item.daysWaiting !== undefined ? (
                    <Badge tone="warning">{item.daysWaiting}d awaiting</Badge>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  {(item.contactName || item.customerName) && (
                    <span>Customer: {item.contactName || item.customerName}</span>
                  )}
                  {item.leadTitle && <span>Lead: {item.leadTitle}</span>}
                  {item.assigneeName && <span>Assigned: {item.assigneeName}</span>}
                  {item.dueAt && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDateTime(item.dueAt)}
                    </span>
                  )}
                </div>

                {item.reasons?.length > 0 && (
                  <p className="text-xs text-slate-600">{item.reasons.join(' · ')}</p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {tab === 'stale' && (
                  <Link to={`/w/${workspaceId}/leads/${item.id}`}>
                    <Button size="sm" variant="secondary">Open Lead</Button>
                  </Link>
                )}
                {tab === 'awaiting' && (
                  <Link to={`/w/${workspaceId}/quotations/${item.id}`}>
                    <Button size="sm" variant="secondary">Open Quotation</Button>
                  </Link>
                )}
                {(tab === 'today' || tab === 'overdue' || tab === 'upcoming') && (
                  <>
                    <Link to={`/w/${workspaceId}/tasks/${item.id}`}>
                      <Button size="sm" variant="secondary">View</Button>
                    </Link>
                    {canComplete && (
                      <Button
                        size="sm"
                        disabled={completeMutation.isPending}
                        onClick={() => completeMutation.mutate({ taskId: item.id })}
                      >
                        Complete
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} items)
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
