import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpDown, Edit2, Eye, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { formatMoney, formatQuotationDate } from '../utils/quotationFormatters.js';
import { QuotationStatusBadge } from './QuotationStatusBadge.jsx';

export function QuotationTable({
  workspaceId,
  items = [],
  pagination = { page: 1, total: 0, totalPages: 1 },
  onPageChange,
  onToggleSort,
  canUpdate,
  canDelete,
  canManageItem,
  onDeleteClick,
}) {
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => onToggleSort('quotationNumber')}
                  className="inline-flex items-center gap-1 hover:text-slate-900"
                >
                  Quotation # <ArrowUpDown className="h-3.5 w-3.5" />
                </button>
              </th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => onToggleSort('issueDate')}
                  className="inline-flex items-center gap-1 hover:text-slate-900"
                >
                  Issue Date <ArrowUpDown className="h-3.5 w-3.5" />
                </button>
              </th>
              <th className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => onToggleSort('validUntil')}
                  className="inline-flex items-center gap-1 hover:text-slate-900"
                >
                  Valid Until <ArrowUpDown className="h-3.5 w-3.5" />
                </button>
              </th>
              <th className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => onToggleSort('grandTotal')}
                  className="inline-flex items-center gap-1 hover:text-slate-900"
                >
                  Amount <ArrowUpDown className="h-3.5 w-3.5" />
                </button>
              </th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Assigned To</th>
              <th className="px-4 py-3">Created By</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {items.map((q) => {
              const isDraft = q.status === 'DRAFT';
              const canEditRow = canUpdate && isDraft && canManageItem(q);
              const canDeleteRow =
                canDelete && q.status !== 'ACCEPTED' && q.status !== 'CONVERTED';

              return (
                <tr key={q.id} className="hover:bg-slate-50/75">
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <Link
                      to={`/w/${workspaceId}/quotations/${q.id}`}
                      className="font-mono text-xs font-semibold text-slate-900 hover:underline"
                    >
                      {q.quotationNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                    <div>{q.customerNameSnapshot || '—'}</div>
                    {q.customerEmailSnapshot && (
                      <div className="text-xs text-slate-500">{q.customerEmailSnapshot}</div>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <Link
                      to={`/w/${workspaceId}/quotations/${q.id}`}
                      className="font-medium text-slate-900 hover:underline line-clamp-1"
                    >
                      {q.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                    {formatQuotationDate(q.issueDate)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                    {formatQuotationDate(q.validUntil)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap font-semibold text-slate-900">
                    {formatMoney(q.grandTotal, q.currency)}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <QuotationStatusBadge status={q.status} />
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                    {q.assignee ? q.assignee.name : 'Unassigned'}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                    {q.creator ? q.creator.name : '—'}
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap text-right">
                    <div className="inline-flex items-center gap-1">
                      <Link to={`/w/${workspaceId}/quotations/${q.id}`}>
                        <Button variant="ghost" size="sm" aria-label={`View ${q.quotationNumber}`}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </Link>
                      {canEditRow && (
                        <Link to={`/w/${workspaceId}/quotations/${q.id}/edit`}>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${q.quotationNumber}`}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                        </Link>
                      )}
                      {canDeleteRow && (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Delete ${q.quotationNumber}`}
                          onClick={() => onDeleteClick(q)}
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
        <span>
          Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={pagination.page <= 1}
            onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
          >
            Previous
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => onPageChange(pagination.page + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </Card>
  );
}
