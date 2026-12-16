import React, { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { FileText, Plus, RefreshCw } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { EmptyState } from '../../../components/feedback/EmptyState.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { useCurrentUser } from '../../auth/hooks/useAuth.js';
import { useWorkspaceMembers } from '../../workspaces/hooks/useWorkspaces.js';
import { QuotationFilters } from '../components/QuotationFilters.jsx';
import { QuotationSkeleton } from '../components/QuotationSkeleton.jsx';
import { QuotationTable } from '../components/QuotationTable.jsx';
import { useDeleteQuotation, useQuotations } from '../hooks/useQuotations.js';

export function QuotationsPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext();
  const { data: currentUser } = useCurrentUser();
  const permissions = workspace.membership?.permissions || [];
  const role = workspace.membership?.role;

  const canCreate = permissions.includes('quotations.create');
  const canUpdate = permissions.includes('quotations.update');
  const canDelete = permissions.includes('quotations.delete');

  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [deletingQuotation, setDeletingQuotation] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  const queryParams = {
    q: searchInput.trim() || undefined,
    status: statusFilter || undefined,
    assignedTo: assignedTo || undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    sortBy,
    sortOrder,
    page,
    limit: 15,
  };

  const { data, isLoading, isFetching, error, refetch } = useQuotations(workspaceId, queryParams);
  const { data: members = [] } = useWorkspaceMembers(workspaceId);
  const deleteMutation = useDeleteQuotation(workspaceId);

  const items = data?.items || [];
  const pagination = data?.pagination || { page: 1, total: 0, totalPages: 1 };

  const canManageItem = (q) => {
    if (role !== 'MEMBER') return true;
    return q.createdBy === currentUser?.id || q.assignedTo === currentUser?.id;
  };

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
    if (!deletingQuotation) return;
    try {
      await deleteMutation.mutateAsync(deletingQuotation.id);
      setSuccessMsg(`Quotation ${deletingQuotation.quotationNumber} was soft-deleted.`);
      setDeletingQuotation(null);
    } catch {
      // handled by deleteMutation.error
    }
  };

  const resetFilters = () => {
    setSearchInput('');
    setStatusFilter('');
    setAssignedTo('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const hasFilters = Boolean(searchInput || statusFilter || assignedTo || startDate || endDate);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Quotations</h1>
            <Badge tone="neutral">{pagination.total}</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Create, manage and track your business quotations.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to={`/w/${workspaceId}/quotations/templates`}>
            <Button variant="secondary" size="sm">
              <FileText className="h-4 w-4" />
              Templates
            </Button>
          </Link>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="Refresh quotations"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {canCreate && (
            <Link to={`/w/${workspaceId}/quotations/new`}>
              <Button>
                <Plus className="h-4 w-4" />
                Create Quotation
              </Button>
            </Link>
          )}
        </div>
      </div>

      <QuotationFilters
        searchInput={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        statusFilter={statusFilter}
        onStatusChange={(val) => {
          setStatusFilter(val);
          setPage(1);
        }}
        assignedTo={assignedTo}
        onAssignedToChange={(val) => {
          setAssignedTo(val);
          setPage(1);
        }}
        startDate={startDate}
        onStartDateChange={(val) => {
          setStartDate(val);
          setPage(1);
        }}
        endDate={endDate}
        onEndDateChange={(val) => {
          setEndDate(val);
          setPage(1);
        }}
        members={members}
        hasFilters={hasFilters}
        onReset={resetFilters}
      />

      {successMsg && <Alert variant="success">{successMsg}</Alert>}
      {deleteMutation.error && <Alert variant="error">{deleteMutation.error.message}</Alert>}

      {isLoading ? (
        <QuotationSkeleton rows={6} />
      ) : error ? (
        <Alert variant="error" title="Could not load quotations">
          <div className="flex items-center justify-between gap-4">
            <span>{error.message}</span>
            <Button size="sm" variant="secondary" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={FileText}
            title={hasFilters ? 'No matching quotations' : 'No quotations yet'}
            description={
              hasFilters
                ? 'Try adjusting your search or filter criteria.'
                : 'Create your first commercial quotation for a customer or lead.'
            }
            action={
              hasFilters ? (
                <Button variant="secondary" onClick={resetFilters}>
                  Reset filters
                </Button>
              ) : (
                canCreate && (
                  <Link to={`/w/${workspaceId}/quotations/new`}>
                    <Button>
                      <Plus className="h-4 w-4" />
                      Create Quotation
                    </Button>
                  </Link>
                )
              )
            }
          />
        </Card>
      ) : (
        <QuotationTable
          workspaceId={workspaceId}
          items={items}
          pagination={pagination}
          onPageChange={setPage}
          onToggleSort={toggleSort}
          canUpdate={canUpdate}
          canDelete={canDelete}
          canManageItem={canManageItem}
          onDeleteClick={(q) => {
            setSuccessMsg('');
            setDeletingQuotation(q);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingQuotation)}
        onClose={() => setDeletingQuotation(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteMutation.isPending}
        title="Delete quotation"
        description={`Are you sure you want to delete ${deletingQuotation?.quotationNumber}? This performs a soft deletion so historical records are preserved safely.`}
      />
    </div>
  );
}
