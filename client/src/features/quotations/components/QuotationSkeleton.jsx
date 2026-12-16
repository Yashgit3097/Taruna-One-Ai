import React from 'react';
import { Card } from '../../../components/ui/Card.jsx';

export function QuotationSkeleton({ rows = 5 }) {
  return (
    <Card className="overflow-hidden">
      <div className="divide-y divide-slate-200 p-4 space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 pt-3 first:pt-0">
            <div className="space-y-2 flex-1">
              <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200" />
              <div className="h-3 w-1/4 animate-pulse rounded bg-slate-100" />
            </div>
            <div className="h-6 w-20 animate-pulse rounded-full bg-slate-200" />
            <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
          </div>
        ))}
      </div>
    </Card>
  );
}
