import React from 'react';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { formatMoney, formatQuotationDateTime } from '../utils/quotationFormatters.js';

export function QuotationVersionHistory({ versions = [], currency = 'INR' }) {
  return (
    <Card className="p-5 space-y-4">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
        Version History ({versions.length})
      </h2>

      {versions.length === 0 ? (
        <p className="text-sm text-slate-500">No version snapshots recorded yet.</p>
      ) : (
        <div className="divide-y divide-slate-200">
          {versions.map((ver) => (
            <div
              key={ver.id}
              className="flex flex-col justify-between gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone="neutral">v{ver.versionNumber}</Badge>
                  <span className="text-sm font-medium text-slate-900">
                    {ver.changeSummary || 'Snapshot'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Created by {ver.creator?.name || 'Unknown'} ·{' '}
                  {formatQuotationDateTime(ver.createdAt)}
                </p>
              </div>
              {ver.snapshot?.totals?.grandTotal !== undefined && (
                <span className="text-sm font-semibold text-slate-900">
                  {formatMoney(ver.snapshot.totals.grandTotal, ver.snapshot.currency || currency)}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
