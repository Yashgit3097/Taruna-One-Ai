import React, { useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Edit2,
  Mail,
  Phone,
  Plus,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { RecommendedActionsCard } from '../../automation/components/RecommendedActionsCard.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { formatCurrency, formatDate, formatDateTime } from '../../../utils/formatters.js';
import { useWorkspaceMembers } from '../../workspaces/hooks/useWorkspaces.js';
import { DynamicFieldValue } from '../../crmConfig/components/DynamicFieldsSection.jsx';
import { useWorkspaceCrmConfig } from '../../crmConfig/hooks/useCrmConfig.js';
import { TaskFormModal } from '../../tasks/components/TaskFormModal.jsx';
import { STATUS_META as TASK_STATUS_META } from '../../tasks/constants/taskOptions.js';
import { LeadFormModal } from '../components/LeadFormModal.jsx';
import { LEAD_STATUSES, PRIORITY_TONE, STATUS_META } from '../constants/leadOptions.js';
import {
  useAddLeadNoteMutation,
  useDeleteLeadMutation,
  useLeadDetail,
  useUpdateLeadStatusMutation,
} from '../hooks/useLeads.js';

export function LeadDetailPage() {
  const { workspaceId, leadId } = useParams();
  const navigate = useNavigate();
  const { workspace } = useOutletContext();
  const permissions = workspace.membership?.permissions || [];
  const canUpdate = permissions.includes('leads.update');
  const canDelete = permissions.includes('leads.delete');
  const canChangeStatus = permissions.includes('leads.change_status');
  const canAssign = permissions.includes('leads.assign');

  const { data, isLoading, error } = useLeadDetail(workspaceId, leadId);
  const { data: members = [] } = useWorkspaceMembers(workspaceId);
  const { data: crmConfig } = useWorkspaceCrmConfig(workspaceId);
  const leadCustomFields = (crmConfig?.leadFields || []).filter(
    (f) => f.isActive !== false && f.visibleInDetails !== false
  );
  const stageList =
    crmConfig?.leadStages?.filter((s) => s.isActive !== false) ||
    LEAD_STATUSES.map((s) => ({ stageKey: s, label: STATUS_META[s]?.label || s, outcome: s === 'WON' ? 'WON' : s === 'LOST' ? 'LOST' : 'OPEN' }));
  const statusMutation = useUpdateLeadStatusMutation(workspaceId);
  const addNoteMutation = useAddLeadNoteMutation(workspaceId, leadId);
  const deleteMutation = useDeleteLeadMutation(workspaceId);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [nowMs] = useState(() => Date.now());
  const canCreateTask = permissions.includes('tasks.create');
  const canAssignTask = permissions.includes('tasks.assign');

  if (isLoading) return <Spinner label="Loading lead details..." />;

  if (error || !data?.lead) {
    return (
      <div className="space-y-4">
        <Link
          to={`/w/${workspaceId}/leads`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Leads
        </Link>
        <Alert variant="error" title="Lead not found">
          {error?.message || 'This lead does not exist or you do not have access.'}
        </Alert>
      </div>
    );
  }

  const { lead, relatedTasks = [], activities = [] } = data;
  const statusMeta = STATUS_META[lead.status] || { label: lead.status, tone: 'neutral' };

  const handleStageChange = async (newStatus) => {
    if (newStatus === lead.status) return;
    try {
      await statusMutation.mutateAsync({ leadId: lead.id, status: newStatus });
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
      await deleteMutation.mutateAsync(lead.id);
      navigate(`/w/${workspaceId}/leads`, { replace: true });
    } catch {
      // handled by mutation.error
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to={`/w/${workspaceId}/leads`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Leads
      </Link>

      {/* Header */}
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold text-slate-900">{lead.title}</h1>
              <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
              <Badge tone={PRIORITY_TONE[lead.priority] || 'neutral'}>{lead.priority}</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {lead.companyName || 'No company specified'} · Estimated value{' '}
              <span className="font-semibold text-slate-900">
                {formatCurrency(lead.estimatedValue, workspace.currency)}
              </span>
            </p>
          </div>

          {(canUpdate || canDelete) && (
            <div className="flex items-center gap-2">
              {canUpdate && (
                <Button variant="secondary" onClick={() => setEditOpen(true)}>
                  <Edit2 className="h-4 w-4" />
                  Edit
                </Button>
              )}
              {canDelete && (
                <Button variant="danger" onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Stage Bar */}
        {canChangeStatus && (
          <div className="mt-6 border-t border-slate-200 pt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pipeline Stage
            </p>
            {statusMutation.error && (
              <Alert variant="error" className="mb-3">
                {statusMutation.error.message}
              </Alert>
            )}
            <div className="flex flex-wrap gap-2">
              {stageList.map((st) => {
                const stage = st.stageKey;
                const isActive = lead.status === stage;
                const isWon = st.outcome === 'WON' || stage === 'WON';
                const isLost = st.outcome === 'LOST' || stage === 'LOST';
                return (
                  <button
                    key={stage}
                    type="button"
                    disabled={statusMutation.isPending}
                    onClick={() => handleStageChange(stage)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? isWon
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : isLost
                            ? 'border-red-600 bg-red-600 text-white'
                            : 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {isWon && <CheckCircle2 className="h-3.5 w-3.5" />}
                    {isLost && <XCircle className="h-3.5 w-3.5" />}
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Metadata */}
        <div className="space-y-6 lg:col-span-1">
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Lead Details
            </h2>

            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Source</dt>
                <dd className="font-medium text-slate-900">{lead.source}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Assigned To</dt>
                <dd className="font-medium text-slate-900">
                  {lead.assignee ? lead.assignee.name : 'Unassigned'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Expected Close</dt>
                <dd className="inline-flex items-center gap-1 text-slate-900">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  {formatDate(lead.expectedClosingDate)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Created</dt>
                <dd className="text-slate-700">{formatDate(lead.createdAt)}</dd>
              </div>
            </dl>

            <div className="border-t border-slate-200 pt-4 space-y-2.5 text-sm">
              <div className="flex items-center gap-2 text-slate-700">
                <Mail className="h-4 w-4 text-slate-400" />
                <span>{lead.email || '—'}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <Phone className="h-4 w-4 text-slate-400" />
                <span>{lead.phone || '—'}</span>
              </div>
            </div>

            {lead.contact && (
              <div className="border-t border-slate-200 pt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Related Contact
                </p>
                <Link
                  to={`/w/${workspaceId}/contacts/${lead.contact.id}`}
                  className="flex items-center gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50"
                >
                  <User className="h-4 w-4 text-slate-500" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {lead.contact.fullName}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {lead.contact.email || lead.contact.companyName || 'View contact'}
                    </p>
                  </div>
                </Link>
              </div>
            )}
          </Card>
        </div>

        {/* Right: Description & Activity Timeline */}
        <div className="space-y-6 lg:col-span-2">
          <RecommendedActionsCard
            workspaceId={workspaceId}
            entityType="LEAD"
            entityId={leadId}
            canCreateTask={canCreateTask}
          />
          <Card className="p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Description
            </h2>
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
              {lead.description || 'No description added for this lead.'}
            </p>
          </Card>

          {leadCustomFields.length > 0 && (
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Opportunity Custom Fields
              </h2>
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                {leadCustomFields.map((field) => (
                  <div key={field.fieldKey}>
                    <dt className="text-xs text-slate-500">{field.label}</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">
                      <DynamicFieldValue
                        field={field}
                        value={lead.customFields?.[field.fieldKey]}
                        currency={workspace.currency}
                      />
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Follow-ups &amp; Tasks ({relatedTasks.length})
              </h2>
              {canCreateTask && (
                <Button size="sm" variant="secondary" onClick={() => setFollowUpOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Schedule Follow-up
                </Button>
              )}
            </div>

            {relatedTasks.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No follow-ups or tasks scheduled for this lead yet.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-200">
                {relatedTasks.map((t) => {
                  const st = TASK_STATUS_META[t.status] || { label: t.status, tone: 'neutral' };
                  const isOverdue =
                    t.dueAt &&
                    t.status !== 'COMPLETED' &&
                    t.status !== 'CANCELLED' &&
                    new Date(t.dueAt).getTime() < nowMs;
                  return (
                    <Link
                      key={t.id}
                      to={`/w/${workspaceId}/tasks/${t.id}`}
                      className="flex items-center justify-between py-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{t.title}</p>
                        <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                          <span>{t.taskType.replace('_', ' ')}</span>
                          {t.dueAt && (
                            <span className={`inline-flex items-center gap-1 ${isOverdue ? 'font-semibold text-red-600' : ''}`}>
                              <Calendar className="h-3 w-3" />
                              {formatDate(t.dueAt)}
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {isOverdue && <Badge tone="danger">Overdue</Badge>}
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Activity Timeline &amp; Notes
            </h2>

            {canUpdate && (
              <form onSubmit={handleAddNote} className="space-y-2">
                {addNoteMutation.error && (
                  <Alert variant="error">{addNoteMutation.error.message}</Alert>
                )}
                <textarea
                  rows={2}
                  placeholder="Add a call summary, meeting note, or next step..."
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

      <LeadFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        workspaceId={workspaceId}
        lead={lead}
        members={members}
        canAssign={canAssign}
        currency={workspace.currency}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleteMutation.isPending}
        title="Delete lead"
        description={`Are you sure you want to delete "${lead.title}"?`}
      />

      <TaskFormModal
        open={followUpOpen}
        onClose={() => setFollowUpOpen(false)}
        workspaceId={workspaceId}
        members={members}
        canAssign={canAssignTask}
        defaults={{
          taskType: 'CALL',
          relatedEntityType: 'LEAD',
          relatedLeadId: lead.id,
        }}
      />
    </div>
  );
}
