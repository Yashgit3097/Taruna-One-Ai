import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, XCircle } from 'lucide-react';
import { Badge } from '../../../components/ui/Badge.jsx';
import { formatCurrency, formatDate } from '../../../utils/formatters.js';
import { useWorkspaceCrmConfig } from '../../crmConfig/hooks/useCrmConfig.js';
import { LEAD_STATUSES, PRIORITY_TONE, STATUS_META } from '../constants/leadOptions.js';

export function LeadsKanbanBoard({
  workspaceId,
  leads = [],
  currency = 'INR',
  canChangeStatus = false,
  isUpdating = false,
  onStatusChange,
}) {
  const [draggedLeadId, setDraggedLeadId] = useState(null);
  const [dragOverStage, setDragOverStage] = useState(null);
  const { data: crmConfig } = useWorkspaceCrmConfig(workspaceId);

  const stages =
    crmConfig?.leadStages?.filter((s) => s.isActive !== false) ||
    LEAD_STATUSES.map((s) => ({
      stageKey: s,
      label: STATUS_META[s]?.label || s,
      outcome: s === 'WON' ? 'WON' : s === 'LOST' ? 'LOST' : 'OPEN',
    }));

  const grouped = stages.reduce((acc, st) => {
    acc[st.stageKey] = [];
    return acc;
  }, {});

  for (const lead of leads) {
    if (grouped[lead.status]) {
      grouped[lead.status].push(lead);
    }
  }

  const handleDrop = (stage) => {
    setDragOverStage(null);
    if (!canChangeStatus || !draggedLeadId) return;
    const target = leads.find((l) => l.id === draggedLeadId);
    if (target && target.status !== stage) {
      onStatusChange(target.id, stage);
    }
    setDraggedLeadId(null);
  };

  return (
    <div className="flex gap-4 overflow-x-auto pb-4" role="region" aria-label="Lead pipeline board">
      {stages.map((st) => {
        const stage = st.stageKey;
        const stageLeads = grouped[stage] || [];
        const meta = { label: st.label || STATUS_META[stage]?.label || stage };
        const stageTotal = stageLeads.reduce((sum, l) => sum + Number(l.estimatedValue || 0), 0);
        const isWon = st.outcome === 'WON' || stage === 'WON';
        const isLost = st.outcome === 'LOST' || stage === 'LOST';

        return (
          <div
            key={stage}
            onDragOver={(e) => {
              if (!canChangeStatus) return;
              e.preventDefault();
              setDragOverStage(stage);
            }}
            onDragLeave={() => setDragOverStage(null)}
            onDrop={() => handleDrop(stage)}
            className={`flex w-72 shrink-0 flex-col rounded-xl border transition-colors ${
              dragOverStage === stage
                ? 'border-slate-900 bg-slate-100/80'
                : isWon
                  ? 'border-emerald-200 bg-emerald-50/40'
                  : isLost
                    ? 'border-red-200 bg-red-50/40'
                    : 'border-slate-200 bg-slate-100/60'
            }`}
          >
            {/* Column Header */}
            <div className="border-b border-slate-200/80 px-3.5 py-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {isWon && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                  {isLost && <XCircle className="h-4 w-4 text-red-600" />}
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                    {meta.label}
                  </span>
                </div>
                <Badge tone={meta.tone}>{stageLeads.length}</Badge>
              </div>
              <p className="mt-1 text-xs font-medium text-slate-500">
                {formatCurrency(stageTotal, currency)}
              </p>
            </div>

            {/* Cards */}
            <div className="flex-1 space-y-2.5 p-2.5 min-h-[220px]">
              {stageLeads.length === 0 ? (
                <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-slate-300/80 text-xs text-slate-400">
                  No leads in {meta.label.toLowerCase()}
                </div>
              ) : (
                stageLeads.map((lead) => (
                  <div
                    key={lead.id}
                    draggable={canChangeStatus && !isUpdating}
                    onDragStart={() => setDraggedLeadId(lead.id)}
                    onDragEnd={() => {
                      setDraggedLeadId(null);
                      setDragOverStage(null);
                    }}
                    className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs transition-shadow hover:shadow-sm ${
                      canChangeStatus ? 'cursor-grab active:cursor-grabbing' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/w/${workspaceId}/leads/${lead.id}`}
                        className="text-sm font-semibold text-slate-900 hover:underline line-clamp-2"
                      >
                        {lead.title}
                      </Link>
                      <Badge tone={PRIORITY_TONE[lead.priority] || 'neutral'}>
                        {lead.priority}
                      </Badge>
                    </div>

                    <p className="mt-1 truncate text-xs text-slate-500">
                      {lead.companyName || lead.contact?.fullName || 'No company'}
                    </p>

                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">
                        {formatCurrency(lead.estimatedValue, currency)}
                      </span>
                      <span className="truncate text-slate-500">
                        {lead.assignee ? lead.assignee.name : 'Unassigned'}
                      </span>
                    </div>

                    {lead.expectedClosingDate && (
                      <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-500">
                        <Calendar className="h-3 w-3" />
                        <span>Close: {formatDate(lead.expectedClosingDate)}</span>
                      </div>
                    )}

                    {/* Keyboard & mobile accessible stage switcher */}
                    {canChangeStatus && (
                      <div className="mt-3 border-t border-slate-100 pt-2">
                        <select
                          aria-label={`Change stage for ${lead.title}`}
                          value={lead.status}
                          disabled={isUpdating}
                          onChange={(e) => onStatusChange(lead.id, e.target.value)}
                          className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 focus:border-slate-900 focus:outline-none"
                        >
                          {LEAD_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              Stage: {STATUS_META[s].label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
