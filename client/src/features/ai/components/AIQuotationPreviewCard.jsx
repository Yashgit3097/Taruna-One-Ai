import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Edit2, ExternalLink, FileText, XCircle } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { formatMoney, formatQuotationDate } from '../../quotations/utils/quotationFormatters.js';
import {
  useCancelAIActionMutation,
  useConfirmAIActionMutation,
} from '../hooks/useAI.js';

const STATUS_BADGE = {
  PENDING: { label: 'Unsaved Draft · Awaiting Confirmation', tone: 'warning' },
  EXECUTING: { label: 'Creating Quotation...', tone: 'brand' },
  EXECUTED: { label: 'Quotation Created', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
  EXPIRED: { label: 'Expired', tone: 'danger' },
  FAILED: { label: 'Failed', tone: 'danger' },
};

export function AIQuotationPreviewCard({
  workspaceId,
  userId,
  conversationId,
  action,
  onEditDraft,
}) {
  const confirmMutation = useConfirmAIActionMutation(workspaceId, userId, conversationId);
  const cancelMutation = useCancelAIActionMutation(workspaceId, userId, conversationId);

  const badge = STATUS_BADGE[action.status] || STATUS_BADGE.PENDING;
  const qp = action.previewData?.quotationPreview || {};
  const customer = qp.customerSnapshot || {};
  const items = qp.items || [];
  const totals = qp.totals || {};
  const currency = qp.currency || 'INR';

  const createdQuotationId = action.resultData?.entityId;
  const createdQuotationNumber = action.resultData?.quotationNumber;

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-slate-700" />
          <div>
            <p className="font-semibold text-slate-900">{qp.title || 'Quotation Draft'}</p>
            <p className="text-xs text-slate-500">
              {customer.name || 'Customer'}
              {createdQuotationNumber ? ` · ${createdQuotationNumber}` : ''}
            </p>
          </div>
        </div>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>

      {/* Metadata */}
      <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-white p-3 text-xs sm:grid-cols-4">
        <div>
          <span className="text-slate-500">Issue Date</span>
          <p className="font-medium text-slate-900">{formatQuotationDate(qp.issueDate)}</p>
        </div>
        <div>
          <span className="text-slate-500">Valid Until</span>
          <p className="font-medium text-slate-900">{formatQuotationDate(qp.validUntil)}</p>
        </div>
        <div>
          <span className="text-slate-500">Currency</span>
          <p className="font-medium text-slate-900">{currency}</p>
        </div>
        <div>
          <span className="text-slate-500">Email</span>
          <p className="truncate font-medium text-slate-900">{customer.email || '—'}</p>
        </div>
      </div>

      {/* Items Table */}
      {items.length > 0 && (
        <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="px-3 py-2 text-left">Item</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2 text-right">Unit Price</th>
                <th className="px-3 py-2 text-right">Discount</th>
                <th className="px-3 py-2 text-right">Tax</th>
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.map((it, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2 font-medium text-slate-900">{it.name}</td>
                  <td className="px-3 py-2 text-right text-slate-700">
                    {Number(it.quantity)} {it.unit}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-700">
                    {formatMoney(it.unitPrice, currency)}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-600">
                    {Number(it.discountAmount) > 0
                      ? `-${formatMoney(it.discountAmount, currency)}`
                      : '—'}
                  </td>
                  <td className="px-3 py-2 text-right text-slate-600">
                    {Number(it.taxRate)}%
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-slate-900">
                    {formatMoney(it.lineTotal, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Totals */}
      <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-xs space-y-1">
        <div className="flex justify-between text-slate-600">
          <span>Subtotal</span>
          <span>{formatMoney(totals.subtotal, currency)}</span>
        </div>
        {Number(totals.discountAmount) > 0 && (
          <div className="flex justify-between text-slate-600">
            <span>Discount</span>
            <span>-{formatMoney(totals.discountAmount, currency)}</span>
          </div>
        )}
        <div className="flex justify-between text-slate-600">
          <span>Taxable Amount</span>
          <span>{formatMoney(totals.taxableAmount, currency)}</span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>Tax</span>
          <span>{formatMoney(totals.taxAmount, currency)}</span>
        </div>
        <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-semibold text-slate-900">
          <span>Grand Total</span>
          <span>{formatMoney(totals.grandTotal, currency)}</span>
        </div>
      </div>

      {(qp.notes || qp.termsAndConditions) && (
        <div className="mt-3 space-y-1 text-xs text-slate-600">
          {qp.notes && (
            <p>
              <strong className="text-slate-700">Notes:</strong> {qp.notes}
            </p>
          )}
          {qp.termsAndConditions && (
            <p>
              <strong className="text-slate-700">Terms:</strong> {qp.termsAndConditions}
            </p>
          )}
        </div>
      )}

      {(confirmMutation.error || cancelMutation.error || action.errorMessage) && (
        <Alert variant="error" className="mt-3">
          {confirmMutation.error?.message || cancelMutation.error?.message || action.errorMessage}
        </Alert>
      )}

      {action.status === 'EXECUTED' && (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="h-4 w-4" />
            {action.resultData?.message || 'Quotation created.'}
          </span>
          {createdQuotationId && (
            <Link
              to={`/w/${workspaceId}/quotations/${createdQuotationId}`}
              className="inline-flex items-center gap-1 font-semibold underline"
            >
              Open Quotation <ExternalLink className="h-3 w-3" />
            </Link>
          )}
        </div>
      )}

      {action.status === 'CANCELLED' && (
        <p className="mt-2 inline-flex items-center gap-1 text-xs text-slate-500">
          <XCircle className="h-3.5 w-3.5" /> Cancelled or superseded. No quotation was created from this preview.
        </p>
      )}

      {action.status === 'PENDING' && (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={confirmMutation.isPending || cancelMutation.isPending}
            onClick={() => cancelMutation.mutate(action.id)}
          >
            Cancel
          </Button>
          {onEditDraft && (
            <Button
              variant="secondary"
              size="sm"
              disabled={confirmMutation.isPending || cancelMutation.isPending}
              onClick={() => onEditDraft(action)}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Edit Details
            </Button>
          )}
          <Button
            size="sm"
            loading={confirmMutation.isPending}
            disabled={cancelMutation.isPending}
            onClick={() => confirmMutation.mutate(action.id)}
          >
            Confirm and Create Quotation
          </Button>
        </div>
      )}
    </div>
  );
}
