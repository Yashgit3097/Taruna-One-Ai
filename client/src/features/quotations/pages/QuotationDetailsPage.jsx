import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Edit2, RotateCcw, Send, Trash2 } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { useCurrentUser } from '../../auth/hooks/useAuth.js';
import { DynamicFieldValue } from '../../crmConfig/components/DynamicFieldsSection.jsx';
import { useWorkspaceCrmConfig } from '../../crmConfig/hooks/useCrmConfig.js';
import { QuotationActivityTimeline } from '../components/QuotationActivityTimeline.jsx';
import { QuotationDocumentsCard } from '../components/QuotationDocumentsCard.jsx';
import { QuotationLifecycleCard } from '../components/QuotationLifecycleCard.jsx';
import { QuotationSendModal } from '../components/QuotationSendModal.jsx';
import { QuotationStatusBadge } from '../components/QuotationStatusBadge.jsx';
import { QuotationTotals } from '../components/QuotationTotals.jsx';
import { QuotationVersionHistory } from '../components/QuotationVersionHistory.jsx';
import {
  useCancelQuotation,
  useDeleteQuotation,
  useQuotationActivities,
  useQuotationDetails,
  useQuotationVersions,
  useReviseQuotation,
} from '../hooks/useQuotations.js';
import { formatPricingBasis, formatPricingRate } from '../utils/quotationCalculations.js';
import { formatMoney, formatQuotationDate } from '../utils/quotationFormatters.js';

export function QuotationDetailsPage() {
  const { workspaceId, quotationId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { workspace } = useOutletContext();
  const { data: currentUser } = useCurrentUser();
  const permissions = workspace.membership?.permissions || [];
  const role = workspace.membership?.role;

  const canUpdate = permissions.includes('quotations.update');
  const canDelete = permissions.includes('quotations.delete');
  const canSend = permissions.includes('quotations.send');
  const canRevise = permissions.includes('quotations.revise');
  const canCancel = permissions.includes('quotations.cancel');
  const canManageTemplates = permissions.includes('quotations.templates.manage');

  const { data, isLoading, error } = useQuotationDetails(workspaceId, quotationId);
  const { data: crmConfig } = useWorkspaceCrmConfig(workspaceId);
  const { data: activitiesData } = useQuotationActivities(workspaceId, quotationId);
  const { data: versionsData } = useQuotationVersions(workspaceId, quotationId);
  const deleteMutation = useDeleteQuotation(workspaceId);
  const reviseMutation = useReviseQuotation(workspaceId, quotationId);
  const cancelMutation = useCancelQuotation(workspaceId, quotationId);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [reviseOpen, setReviseOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  if (isLoading) return <Spinner label="Loading quotation..." />;

  if (error || !data?.quotation) {
    return (
      <div className="space-y-4">
        <Link
          to={`/w/${workspaceId}/quotations`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Quotations
        </Link>
        <Alert variant="error" title="Quotation not found">
          {error?.message || 'This quotation does not exist or you do not have access.'}
        </Alert>
      </div>
    );
  }

  const { quotation: q, items = [] } = data;
  const activities = activitiesData?.items || data.activities || [];
  const versions = versionsData || (data.latestVersion ? [data.latestVersion] : []);

  const isOwnerOrAssignee =
    role !== 'MEMBER' || q.createdBy === currentUser?.id || q.assignedTo === currentUser?.id;
  const canEditDraft = canUpdate && q.status === 'DRAFT' && isOwnerOrAssignee;
  const canDeleteQuotation =
    canDelete && q.status !== 'ACCEPTED' && q.status !== 'CONVERTED';

  const subtotalNum = Number(q.subtotal || 0);
  const totalDiscountNum = Number(q.discountAmount || 0);
  const taxableNum = Math.max(0, subtotalNum - totalDiscountNum);

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(q.id);
      navigate(`/w/${workspaceId}/quotations`, { replace: true });
    } catch {
      // handled by deleteMutation.error
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to={`/w/${workspaceId}/quotations`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Quotations
      </Link>

      {location.state?.createdNumber && (
        <Alert variant="success">
          Draft quotation <strong>{location.state.createdNumber}</strong> created successfully.
        </Alert>
      )}
      {location.state?.updated && (
        <Alert variant="success">Quotation updated and totals recalculated.</Alert>
      )}
      {(deleteMutation.error || reviseMutation.error || cancelMutation.error) && (
        <Alert variant="error">
          {deleteMutation.error?.message ||
            reviseMutation.error?.message ||
            cancelMutation.error?.message}
        </Alert>
      )}

      {/* Header */}
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-sm font-semibold text-slate-500">
                {q.quotationNumber}
              </span>
              <QuotationStatusBadge status={q.status} />
            </div>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900">{q.title}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {q.customerNameSnapshot || 'No customer snapshot'} · Created{' '}
              {formatQuotationDate(q.createdAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canSend && ['DRAFT', 'SENT', 'VIEWED', 'NEGOTIATION'].includes(q.status) && (
              <Button onClick={() => setSendOpen(true)}>
                <Send className="h-4 w-4" />
                {q.status === 'DRAFT' ? 'Send Quotation' : 'Resend Email'}
              </Button>
            )}
            {canEditDraft && (
              <Link to={`/w/${workspaceId}/quotations/${q.id}/edit`}>
                <Button variant="secondary">
                  <Edit2 className="h-4 w-4" />
                  Edit Draft
                </Button>
              </Link>
            )}
            {canRevise &&
              isOwnerOrAssignee &&
              ['SENT', 'VIEWED', 'NEGOTIATION', 'REJECTED', 'EXPIRED'].includes(q.status) && (
                <Button variant="secondary" onClick={() => setReviseOpen(true)}>
                  <RotateCcw className="h-4 w-4" />
                  Create Revision
                </Button>
              )}
            {canCancel &&
              isOwnerOrAssignee &&
              ['DRAFT', 'SENT', 'VIEWED', 'NEGOTIATION'].includes(q.status) && (
                <Button variant="secondary" onClick={() => setCancelOpen(true)}>
                  <Ban className="h-4 w-4" />
                  Cancel
                </Button>
              )}
            {canDeleteQuotation && (
              <Button variant="danger" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>
            )}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Column */}
        <div className="space-y-6 lg:col-span-2">
          {/* Customer & Quotation Info */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Customer Information
              </h2>
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Name</dt>
                  <dd className="font-medium text-slate-900">{q.customerNameSnapshot || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Email</dt>
                  <dd className="text-slate-700">{q.customerEmailSnapshot || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Phone</dt>
                  <dd className="text-slate-700">{q.customerPhoneSnapshot || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Address</dt>
                  <dd className="text-slate-700">{q.customerAddressSnapshot || '—'}</dd>
                </div>
              </dl>
            </Card>

            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Quotation Metadata
              </h2>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Issue Date</dt>
                  <dd className="font-medium text-slate-900">
                    {formatQuotationDate(q.issueDate)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Valid Until</dt>
                  <dd className="font-medium text-slate-900">
                    {formatQuotationDate(q.validUntil)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Currency</dt>
                  <dd className="font-medium text-slate-900">{q.currency}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Assigned To</dt>
                  <dd className="font-medium text-slate-900">
                    {q.assignee ? q.assignee.name : 'Unassigned'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Created By</dt>
                  <dd className="text-slate-700">{q.creator ? q.creator.name : '—'}</dd>
                </div>
              </dl>
            </Card>
          </div>

          {/* Items Table */}
          <Card className="overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Line Items ({items.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3">Qty</th>
                    <th className="px-4 py-3">Unit Price</th>
                    <th className="px-4 py-3">Discount</th>
                    <th className="px-4 py-3">Tax</th>
                    <th className="px-4 py-3 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {items.map((it) => (
                    <tr key={it.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{it.name}</p>
                        {it.description && (
                          <p className="text-xs text-slate-500">{it.description}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {formatPricingBasis(it)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {formatPricingRate(it, q.currency, formatMoney)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        {Number(it.discountAmount) > 0
                          ? `-${formatMoney(it.discountAmount, q.currency)}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        {Number(it.taxRate)}% ({formatMoney(it.taxAmount, q.currency)})
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right font-semibold text-slate-900">
                        {formatMoney(it.lineTotal, q.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Notes & Terms */}
          {(crmConfig?.quotationFields || []).filter((f) => f.isActive !== false && f.visibleInDetails !== false).length > 0 && (
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Additional Commercial Details
              </h2>
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                {(crmConfig?.quotationFields || [])
                  .filter((f) => f.isActive !== false && f.visibleInDetails !== false)
                  .map((field) => (
                    <div key={field.fieldKey}>
                      <dt className="text-xs text-slate-500">{field.label}</dt>
                      <dd className="mt-0.5 font-medium text-slate-900">
                        <DynamicFieldValue
                          field={field}
                          value={q.customFields?.[field.fieldKey]}
                          currency={q.currency}
                        />
                      </dd>
                    </div>
                  ))}
              </dl>
            </Card>
          )}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Notes &amp; Terms
            </h2>
            <div>
              <p className="text-xs font-medium text-slate-500">Customer Notes</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">
                {q.notes || 'No customer notes.'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Terms &amp; Conditions</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">
                {q.termsAndConditions || 'No terms and conditions specified.'}
              </p>
            </div>
            {q.internalRemarks && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-medium text-slate-500">
                  Internal Remarks (Workspace Only)
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">
                  {q.internalRemarks}
                </p>
              </div>
            )}
          </Card>

          <QuotationVersionHistory versions={versions} currency={q.currency} />
          <QuotationActivityTimeline activities={activities} />
        </div>

        {/* Right Column: Totals & PDF Documents */}
        <div className="space-y-6 lg:col-span-1">
          <QuotationTotals
            currency={q.currency}
            totals={{
              subtotal: subtotalNum,
              itemDiscounts: 0,
              quotationDiscount: 0,
              discountAmount: totalDiscountNum,
              taxableAmount: taxableNum,
              taxAmount: Number(q.taxAmount || 0),
              grandTotal: Number(q.grandTotal || 0),
            }}
          />
          <QuotationDocumentsCard
            workspaceId={workspaceId}
            quotationId={q.id}
            canManageTemplates={canManageTemplates}
          />
          <QuotationLifecycleCard
            workspaceId={workspaceId}
            quotation={q}
            canSend={canSend}
            canUpdate={canUpdate}
          />
        </div>
      </div>

      <QuotationSendModal
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        workspaceId={workspaceId}
        quotation={q}
      />

      <ConfirmDialog
        open={reviseOpen}
        onClose={() => setReviseOpen(false)}
        onConfirm={async () => {
          await reviseMutation.mutateAsync({});
          setReviseOpen(false);
          navigate(`/w/${workspaceId}/quotations/${q.id}/edit`);
        }}
        loading={reviseMutation.isPending}
        title="Create new quotation revision"
        description={`This will increment ${q.quotationNumber} to v${q.currentVersion + 1} in DRAFT status, revoke older customer portal links, and preserve v${q.currentVersion} in version history.`}
      />

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={async () => {
          await cancelMutation.mutateAsync();
          setCancelOpen(false);
        }}
        loading={cancelMutation.isPending}
        title="Cancel quotation"
        description={`Are you sure you want to cancel ${q.quotationNumber}? Cancelled quotations cannot be sent or accepted.`}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={deleteMutation.isPending}
        title="Delete quotation"
        description={`Are you sure you want to delete ${q.quotationNumber}? This performs a soft deletion so historical records are preserved safely.`}
      />
    </div>
  );
}
