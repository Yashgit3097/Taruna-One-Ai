import React, { useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Edit2,
  Globe,
  Mail,
  MapPin,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { RecommendedActionsCard } from '../../automation/components/RecommendedActionsCard.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getInitials,
} from '../../../utils/formatters.js';
import { useWorkspaceMembers } from '../../workspaces/hooks/useWorkspaces.js';
import { DynamicFieldValue } from '../../crmConfig/components/DynamicFieldsSection.jsx';
import { useWorkspaceCrmConfig } from '../../crmConfig/hooks/useCrmConfig.js';
import { TaskFormModal } from '../../tasks/components/TaskFormModal.jsx';
import { STATUS_META as TASK_STATUS_META } from '../../tasks/constants/taskOptions.js';
import { ContactFormModal } from '../components/ContactFormModal.jsx';
import {
  useAddContactNoteMutation,
  useContactDetail,
  useDeleteContactMutation,
} from '../hooks/useContacts.js';

export function ContactDetailPage() {
  const { workspaceId, contactId } = useParams();
  const navigate = useNavigate();
  const { workspace } = useOutletContext();
  const permissions = workspace.membership?.permissions || [];
  const canUpdate = permissions.includes('contacts.update');
  const canDelete = permissions.includes('contacts.delete');

  const { data, isLoading, error } = useContactDetail(workspaceId, contactId);
  const { data: members = [] } = useWorkspaceMembers(workspaceId);
  const { data: crmConfig } = useWorkspaceCrmConfig(workspaceId);
  const contactCustomFields = (crmConfig?.contactFields || []).filter(
    (f) => f.isActive !== false && f.visibleInDetails !== false
  );
  const addNoteMutation = useAddContactNoteMutation(workspaceId, contactId);
  const deleteMutation = useDeleteContactMutation(workspaceId);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [nowMs] = useState(() => Date.now());
  const canCreateTask = permissions.includes('tasks.create');
  const canAssignTask = permissions.includes('tasks.assign');

  if (isLoading) return <Spinner label="Loading contact details..." />;

  if (error || !data?.contact) {
    return (
      <div className="space-y-4">
        <Link
          to={`/w/${workspaceId}/contacts`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Contacts
        </Link>
        <Alert variant="error" title="Contact not found">
          {error?.message || 'This contact does not exist or you do not have access.'}
        </Alert>
      </div>
    );
  }

  const { contact, relatedLeads = [], relatedTasks = [], activities = [] } = data;
  const fullAddress = [
    contact.address,
    contact.city,
    contact.state,
    contact.postalCode,
    contact.country,
  ]
    .filter(Boolean)
    .join(', ');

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
      await deleteMutation.mutateAsync(contact.id);
      navigate(`/w/${workspaceId}/contacts`, { replace: true });
    } catch {
      // handled by mutation.error
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to={`/w/${workspaceId}/contacts`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Contacts
      </Link>

      {/* Profile Header */}
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-900 text-lg font-semibold text-white">
              {getInitials(contact.fullName)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold text-slate-900">{contact.fullName}</h1>
                <Badge tone={contact.contactType === 'COMPANY' ? 'brand' : 'neutral'}>
                  {contact.contactType}
                </Badge>
              </div>
              <p className="mt-0.5 text-sm text-slate-600">
                {[contact.jobTitle, contact.companyName].filter(Boolean).join(' · ') ||
                  'No company or title specified'}
              </p>
            </div>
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
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Column: Contact Info */}
        <div className="space-y-6 lg:col-span-1">
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Contact Information
            </h2>

            <dl className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Email</dt>
                  <dd className="text-slate-900">{contact.email || '—'}</dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Phone</dt>
                  <dd className="text-slate-900">{contact.phone || '—'}</dd>
                  {contact.alternatePhone && (
                    <dd className="text-xs text-slate-500">Alt: {contact.alternatePhone}</dd>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Company</dt>
                  <dd className="text-slate-900">{contact.companyName || '—'}</dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Globe className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Website</dt>
                  <dd className="text-slate-900">
                    {contact.website ? (
                      <a
                        href={contact.website}
                        target="_blank"
                        rel="noreferrer"
                        className="underline hover:text-slate-700"
                      >
                        {contact.website}
                      </a>
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-xs text-slate-500">Address</dt>
                  <dd className="text-slate-900">{fullAddress || '—'}</dd>
                </div>
              </div>
            </dl>

            <div className="border-t border-slate-200 pt-4 text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Assigned To</span>
                <span className="font-medium text-slate-900">
                  {contact.assignee ? contact.assignee.name : 'Unassigned'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Created</span>
                <span className="text-slate-700">{formatDate(contact.createdAt)}</span>
              </div>
            </div>

            {contact.tags?.length > 0 && (
              <div className="border-t border-slate-200 pt-4">
                <p className="mb-2 text-xs font-medium text-slate-500">Tags</p>
                <div className="flex flex-wrap gap-1.5">
                  {contact.tags.map((tag) => (
                    <Badge key={tag} tone="neutral">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Description, Related Leads, Activity */}
        <div className="space-y-6 lg:col-span-2">
          <RecommendedActionsCard
            workspaceId={workspaceId}
            entityType="CONTACT"
            entityId={contactId}
            canCreateTask={canCreateTask}
          />
          <Card className="p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Description
            </h2>
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
              {contact.description || 'No description added for this contact.'}
            </p>
          </Card>

          {contactCustomFields.length > 0 && (
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Business Profile Details
              </h2>
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                {contactCustomFields.map((field) => (
                  <div key={field.fieldKey}>
                    <dt className="text-xs text-slate-500">{field.label}</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">
                      <DynamicFieldValue
                        field={field}
                        value={contact.customFields?.[field.fieldKey]}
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
                Related Leads ({relatedLeads.length})
              </h2>
              <Link
                to={`/w/${workspaceId}/leads`}
                className="text-xs font-medium text-slate-700 hover:underline"
              >
                View all leads
              </Link>
            </div>

            {relatedLeads.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No sales leads are linked to this contact yet.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-200">
                {relatedLeads.map((lead) => (
                  <Link
                    key={lead.id}
                    to={`/w/${workspaceId}/leads/${lead.id}`}
                    className="flex items-center justify-between py-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{lead.title}</p>
                      <p className="text-xs text-slate-500">
                        {formatCurrency(lead.estimatedValue, workspace.currency)}
                      </p>
                    </div>
                    <Badge tone={lead.status === 'WON' ? 'success' : lead.status === 'LOST' ? 'danger' : 'neutral'}>
                      {lead.status}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </Card>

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
                No follow-ups or tasks scheduled for this contact yet.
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
              Notes &amp; Activity History
            </h2>

            {canUpdate && (
              <form onSubmit={handleAddNote} className="space-y-2">
                {addNoteMutation.error && (
                  <Alert variant="error">{addNoteMutation.error.message}</Alert>
                )}
                <textarea
                  rows={2}
                  placeholder="Add an internal note about this contact..."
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
                      <span className="font-medium text-slate-700">{act.actor?.name}</span>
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

      <ContactFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        workspaceId={workspaceId}
        contact={contact}
        members={members}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleteMutation.isPending}
        title="Delete contact"
        description={`Are you sure you want to delete ${contact.fullName}?`}
      />

      <TaskFormModal
        open={followUpOpen}
        onClose={() => setFollowUpOpen(false)}
        workspaceId={workspaceId}
        members={members}
        canAssign={canAssignTask}
        defaults={{
          taskType: 'FOLLOW_UP',
          relatedEntityType: 'CONTACT',
          relatedContactId: contact.id,
        }}
      />
    </div>
  );
}
