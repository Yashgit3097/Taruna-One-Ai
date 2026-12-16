import React, { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowUpDown,
  Contact,
  Edit2,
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
import { formatDate, getInitials } from '../../../utils/formatters.js';
import { useWorkspaceMembers } from '../../workspaces/hooks/useWorkspaces.js';
import { ContactFormModal } from '../components/ContactFormModal.jsx';
import { useContacts, useDeleteContactMutation } from '../hooks/useContacts.js';

export function ContactsPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext();
  const permissions = workspace.membership?.permissions || [];
  const canCreate = permissions.includes('contacts.create');
  const canUpdate = permissions.includes('contacts.update');
  const canDelete = permissions.includes('contacts.delete');

  const [searchInput, setSearchInput] = useState('');
  const [contactType, setContactType] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [deletingContact, setDeletingContact] = useState(null);

  const queryParams = {
    q: searchInput.trim() || undefined,
    contactType: contactType || undefined,
    assignedTo: assignedTo || undefined,
    createdFrom: createdFrom || undefined,
    sortBy,
    sortOrder,
    page,
    limit: 15,
  };

  const { data, isLoading, error } = useContacts(workspaceId, queryParams);
  const { data: members = [] } = useWorkspaceMembers(workspaceId);
  const deleteMutation = useDeleteContactMutation(workspaceId);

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

  const handleConfirmDelete = async () => {
    if (!deletingContact) return;
    try {
      await deleteMutation.mutateAsync(deletingContact.id);
      setDeletingContact(null);
    } catch {
      // handled by mutation.error
    }
  };

  const resetFilters = () => {
    setSearchInput('');
    setContactType('');
    setAssignedTo('');
    setCreatedFrom('');
    setPage(1);
  };

  const hasFilters = Boolean(searchInput || contactType || assignedTo || createdFrom);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Contacts</h1>
            <Badge tone="neutral">{pagination.total}</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Manage people and business accounts in {workspace.name}.
          </p>
        </div>

        {canCreate && (
          <Button
            onClick={() => {
              setEditingContact(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Contact
          </Button>
        )}
      </div>

      {/* Search & Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              aria-label="Search contacts"
              placeholder="Search name, company, email, or phone..."
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>

          <select
            aria-label="Filter by contact type"
            value={contactType}
            onChange={(e) => {
              setContactType(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            <option value="">All types</option>
            <option value="PERSON">Person</option>
            <option value="COMPANY">Company</option>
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

          <input
            type="date"
            aria-label="Filter created from date"
            value={createdFrom}
            onChange={(e) => {
              setCreatedFrom(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
          />
        </div>

        {hasFilters && (
          <div className="mt-3 flex justify-end">
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Clear filters
            </Button>
          </div>
        )}
      </Card>

      {deleteMutation.error && <Alert variant="error">{deleteMutation.error.message}</Alert>}

      {/* Table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <Spinner label="Loading contacts..." />
        ) : error ? (
          <div className="p-5">
            <Alert variant="error">{error.message}</Alert>
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Contact}
              title={hasFilters ? 'No matching contacts' : 'No contacts yet'}
              description={
                hasFilters
                  ? 'Try adjusting your search or filter criteria.'
                  : 'Add your first business contact or client to start organizing relationships.'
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
                        setEditingContact(null);
                        setFormOpen(true);
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      Add Contact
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
                        onClick={() => toggleSort('firstName')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Contact <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('companyName')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Company <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Assigned To</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('createdAt')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Created <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    {(canUpdate || canDelete) && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {items.map((contact) => (
                    <tr key={contact.id} className="hover:bg-slate-50/75">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <Link
                          to={`/w/${workspaceId}/contacts/${contact.id}`}
                          className="flex items-center gap-3 group"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                            {getInitials(contact.fullName)}
                          </span>
                          <div>
                            <p className="font-medium text-slate-900 group-hover:underline">
                              {contact.fullName}
                            </p>
                            {contact.jobTitle && (
                              <p className="text-xs text-slate-500">{contact.jobTitle}</p>
                            )}
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                        {contact.companyName || '—'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        {contact.email || '—'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        {contact.phone || '—'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <Badge tone={contact.contactType === 'COMPANY' ? 'brand' : 'neutral'}>
                          {contact.contactType}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                        {contact.assignee ? contact.assignee.name : 'Unassigned'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-500">
                        {formatDate(contact.createdAt)}
                      </td>
                      {(canUpdate || canDelete) && (
                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            {canUpdate && (
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Edit ${contact.fullName}`}
                                onClick={() => {
                                  setEditingContact(contact);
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
                                aria-label={`Delete ${contact.fullName}`}
                                onClick={() => setDeletingContact(contact)}
                                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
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

      <ContactFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingContact(null);
        }}
        workspaceId={workspaceId}
        contact={editingContact}
        members={members}
      />

      <ConfirmDialog
        open={Boolean(deletingContact)}
        onClose={() => setDeletingContact(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteMutation.isPending}
        title="Delete contact"
        description={`Are you sure you want to delete ${deletingContact?.fullName}? This action cannot be undone.`}
      />
    </div>
  );
}
