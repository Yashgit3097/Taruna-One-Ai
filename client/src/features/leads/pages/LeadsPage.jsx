import React, { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowUpDown,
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
import { formatCurrency, formatDate } from '../../../utils/formatters.js';
import { useWorkspaceMembers } from '../../workspaces/hooks/useWorkspaces.js';
import { LeadFormModal } from '../components/LeadFormModal.jsx';
import { LeadsKanbanBoard } from '../components/LeadsKanbanBoard.jsx';
import {
  LEAD_PRIORITIES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  PRIORITY_TONE,
  STATUS_META,
} from '../constants/leadOptions.js';
import {
  useDeleteLeadMutation,
  useLeads,
  useUpdateLeadStatusMutation,
} from '../hooks/useLeads.js';

export function LeadsPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext();
  const permissions = workspace.membership?.permissions || [];
  const canCreate = permissions.includes('leads.create');
  const canUpdate = permissions.includes('leads.update');
  const canDelete = permissions.includes('leads.delete');
  const canChangeStatus = permissions.includes('leads.change_status');
  const canAssign = permissions.includes('leads.assign');

  const [viewMode, setViewMode] = useState('table');
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [deletingLead, setDeletingLead] = useState(null);

  const queryParams = {
    q: searchInput.trim() || undefined,
    status: viewMode === 'table' ? statusFilter || undefined : undefined,
    priority: priorityFilter || undefined,
    source: sourceFilter || undefined,
    assignedTo: assignedTo || undefined,
    sortBy,
    sortOrder,
    page: viewMode === 'kanban' ? 1 : page,
    limit: viewMode === 'kanban' ? 200 : 15,
  };

  const { data, isLoading, error } = useLeads(workspaceId, queryParams);
  const { data: members = [] } = useWorkspaceMembers(workspaceId);
  const statusMutation = useUpdateLeadStatusMutation(workspaceId);
  const deleteMutation = useDeleteLeadMutation(workspaceId);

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

  const handleStatusChange = async (leadId, status) => {
    try {
      await statusMutation.mutateAsync({ leadId, status });
    } catch {
      // handled by statusMutation.error
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingLead) return;
    try {
      await deleteMutation.mutateAsync(deletingLead.id);
      setDeletingLead(null);
    } catch {
      // handled by deleteMutation.error
    }
  };

  const resetFilters = () => {
    setSearchInput('');
    setStatusFilter('');
    setPriorityFilter('');
    setSourceFilter('');
    setAssignedTo('');
    setPage(1);
  };

  const hasFilters = Boolean(
    searchInput || statusFilter || priorityFilter || sourceFilter || assignedTo
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Leads</h1>
            <Badge tone="neutral">{pagination.total}</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Track opportunities and move deals through your sales pipeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Mode Switcher */}
          <div
            role="group"
            aria-label="Leads view mode"
            className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              Table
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
              Pipeline
            </button>
          </div>

          {canCreate && (
            <Button
              onClick={() => {
                setEditingLead(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Lead
            </Button>
          )}
        </div>
      </div>

      {/* Search & Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              aria-label="Search leads"
              placeholder="Search title, company, email, or phone..."
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>

          {viewMode === 'table' && (
            <select
              aria-label="Filter by stage"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
            >
              <option value="">All stages</option>
              {LEAD_STATUSES.map((s) => (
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
            {LEAD_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by source"
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            <option value="">All sources</option>
            {LEAD_SOURCES.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assigned employee"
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

        {hasFilters && (
          <div className="mt-3 flex justify-end">
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Clear filters
            </Button>
          </div>
        )}
      </Card>

      {(statusMutation.error || deleteMutation.error) && (
        <Alert variant="error">
          {statusMutation.error?.message || deleteMutation.error?.message}
        </Alert>
      )}

      {/* Content */}
      {isLoading ? (
        <Card className="p-6">
          <Spinner label="Loading leads..." />
        </Card>
      ) : error ? (
        <Alert variant="error">{error.message}</Alert>
      ) : viewMode === 'kanban' ? (
        <LeadsKanbanBoard
          workspaceId={workspaceId}
          leads={items}
          currency={workspace.currency}
          canChangeStatus={canChangeStatus}
          isUpdating={statusMutation.isPending}
          onStatusChange={handleStatusChange}
        />
      ) : (
        <Card className="overflow-hidden">
          {items.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Kanban}
                title={hasFilters ? 'No matching leads' : 'No leads yet'}
                description={
                  hasFilters
                    ? 'Try adjusting your search or filter criteria.'
                    : 'Create your first sales lead to start tracking your pipeline.'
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
                          setEditingLead(null);
                          setFormOpen(true);
                        }}
                      >
                        <Plus className="h-4 w-4" />
                        Add Lead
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
                          Lead <ArrowUpDown className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-4 py-3">Contact / Company</th>
                      <th className="px-4 py-3">Stage</th>
                      <th className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('estimatedValue')}
                          className="inline-flex items-center gap-1 hover:text-slate-900"
                        >
                          Est. Value <ArrowUpDown className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Source</th>
                      <th className="px-4 py-3">Assigned To</th>
                      <th className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('expectedClosingDate')}
                          className="inline-flex items-center gap-1 hover:text-slate-900"
                        >
                          Expected Close <ArrowUpDown className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      {(canUpdate || canDelete) && <th className="px-4 py-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {items.map((lead) => {
                      const statusMeta = STATUS_META[lead.status] || {
                        label: lead.status,
                        tone: 'neutral',
                      };
                      return (
                        <tr key={lead.id} className="hover:bg-slate-50/75">
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <Link
                              to={`/w/${workspaceId}/leads/${lead.id}`}
                              className="font-medium text-slate-900 hover:underline"
                            >
                              {lead.title}
                            </Link>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                            <div>{lead.companyName || '—'}</div>
                            {lead.contact && (
                              <div className="text-xs text-slate-500">{lead.contact.fullName}</div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap font-medium text-slate-900">
                            {formatCurrency(lead.estimatedValue, workspace.currency)}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <Badge tone={PRIORITY_TONE[lead.priority] || 'neutral'}>
                              {lead.priority}
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                            {lead.source}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                            {lead.assignee ? lead.assignee.name : 'Unassigned'}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-slate-500">
                            {formatDate(lead.expectedClosingDate)}
                          </td>
                          {(canUpdate || canDelete) && (
                            <td className="px-4 py-3.5 whitespace-nowrap text-right">
                              <div className="inline-flex items-center gap-1">
                                {canUpdate && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    aria-label={`Edit ${lead.title}`}
                                    onClick={() => {
                                      setEditingLead(lead);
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
                                    aria-label={`Delete ${lead.title}`}
                                    onClick={() => setDeletingLead(lead)}
                                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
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

      <LeadFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingLead(null);
        }}
        workspaceId={workspaceId}
        lead={editingLead}
        members={members}
        canAssign={canAssign}
        currency={workspace.currency}
      />

      <ConfirmDialog
        open={Boolean(deletingLead)}
        onClose={() => setDeletingLead(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteMutation.isPending}
        title="Delete lead"
        description={`Are you sure you want to delete "${deletingLead?.title}"? This action cannot be undone.`}
      />
    </div>
  );
}
