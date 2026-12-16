import React from 'react';
import { Card } from '../../../components/ui/Card.jsx';
import { formatQuotationDateTime } from '../utils/quotationFormatters.js';

export function QuotationActivityTimeline({ activities = [] }) {
  return (
    <Card className="p-5 space-y-4">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
        Activity Timeline ({activities.length})
      </h2>

      {activities.length === 0 ? (
        <p className="text-sm text-slate-500">No activity recorded yet.</p>
      ) : (
        <div className="divide-y divide-slate-200">
          {activities.map((act) => (
            <div key={act.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-medium text-slate-700">
                  {act.actor?.name || 'System'} · {act.activityType.replace('_', ' ')}
                </span>
                <span>{formatQuotationDateTime(act.createdAt)}</span>
              </div>
              <p className="mt-1 text-sm text-slate-800">{act.description}</p>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
