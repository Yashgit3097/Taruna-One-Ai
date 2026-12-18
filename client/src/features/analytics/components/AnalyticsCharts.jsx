import React from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';

export function MetricDeltaBadge({ delta }) {
  if (!delta || !delta.comparisonAvailable || delta.percentChange === null) {
    return <span className="text-[11px] text-slate-400">No prior baseline</span>;
  }
  const positive = delta.percentChange >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-medium ${
        positive ? 'text-emerald-700' : 'text-red-600'
      }`}
    >
      {positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {positive ? '+' : ''}
      {delta.percentChange}% vs prior
    </span>
  );
}

export function HorizontalBarList({ items = [], valueFormatter = (v) => v }) {
  if (!items || items.length === 0) {
    return <p className="text-xs text-slate-500">No data available for this period.</p>;
  }
  const maxVal = Math.max(1, ...items.map((it) => Number(it.value || 0)));

  return (
    <div className="space-y-2.5">
      {items.map((item, idx) => {
        const val = Number(item.value || 0);
        const pct = Math.max(2, Math.round((val / maxVal) * 100));
        return (
          <div key={`${item.label}-${idx}`} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-800 truncate">{item.label}</span>
              <span className="font-semibold text-slate-900">{valueFormatter(val)}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${pct}%`,
                  backgroundColor: item.color || '#0f172a',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function TrendLineChart({ points = [], height = 140 }) {
  if (!points || points.length === 0) {
    return <p className="py-8 text-center text-xs text-slate-500">No trend data in this period.</p>;
  }

  const width = 520;
  const pad = 20;
  const maxVal = Math.max(1, ...points.map((p) => Number(p.count || 0)));
  const stepX = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0;

  const coords = points.map((p, i) => {
    const x = points.length === 1 ? width / 2 : pad + i * stepX;
    const y = height - pad - (Number(p.count || 0) / maxVal) * (height - pad * 2);
    return { x, y, label: p.bucket, count: p.count };
  });

  const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[320px]" style={{ height }}>
        <line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke="#e2e8f0" />
        {coords.length > 1 && (
          <polyline fill="none" stroke="#0f172a" strokeWidth="2" points={polyline} />
        )}
        {coords.map((c, idx) => (
          <g key={idx}>
            <circle cx={c.x} cy={c.y} r="3.5" fill="#0f172a">
              <title>{`${c.label}: ${c.count}`}</title>
            </circle>
          </g>
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400 px-2">
        <span>{points[0]?.bucket}</span>
        <span>{points[points.length - 1]?.bucket}</span>
      </div>
    </div>
  );
}
