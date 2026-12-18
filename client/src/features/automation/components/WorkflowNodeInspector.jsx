import React from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button.jsx';
import { useWorkspaceCrmConfig } from '../../crmConfig/hooks/useCrmConfig.js';
import { useWorkspaceMembers } from '../../workspaces/hooks/useWorkspaces.js';
import {
  ALLOWLISTED_FIELD_OPTIONS,
  OPERATOR_OPTIONS,
} from '../utils/workflowNodeCatalog.js';

export function WorkflowNodeInspector({ workspaceId, node, onChange, onDelete }) {
  const { data: crmConfig } = useWorkspaceCrmConfig(workspaceId);
  const { data: members = [] } = useWorkspaceMembers(workspaceId);

  if (!node) {
    return (
      <aside className="flex h-full w-72 shrink-0 flex-col items-center justify-center border-l border-slate-200 bg-white p-6 text-center">
        <p className="text-xs font-semibold text-slate-700">No Node Selected</p>
        <p className="mt-1 text-xs text-slate-500">
          Select a node on the canvas to configure its trigger, condition rules, delay, or action.
        </p>
      </aside>
    );
  }

  const cfg = node.config || {};
  const updateCfg = (patch) => onChange(node.id, { config: { ...cfg, ...patch } });
  const stages = crmConfig?.leadStages || [];
  const customFields = (crmConfig?.leadFields || [])
    .concat(crmConfig?.contactFields || [])
    .filter((f) => f.isActive !== false);

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-l border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
        <div>
          <p className="text-xs font-semibold text-slate-900">{node.kind}</p>
          <p className="text-[10px] font-mono text-slate-500">{node.subtype}</p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="text-red-600 hover:bg-red-50"
          onClick={() => onDelete(node.id)}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
        <div>
          <label className="block text-[11px] font-medium text-slate-700">Node Label</label>
          <input
            type="text"
            value={node.label || ''}
            onChange={(e) => onChange(node.id, { label: e.target.value })}
            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>

        {/* CONDITION CONFIG */}
        {node.kind === 'CONDITION' && (
          <div className="space-y-3 border-t border-slate-100 pt-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-700">Match Logic</label>
              <select
                value={cfg.logic || 'AND'}
                onChange={(e) => updateCfg({ logic: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                <option value="AND">All conditions (AND)</option>
                <option value="OR">Any condition (OR)</option>
              </select>
            </div>

            {(cfg.rules || []).map((r, idx) => (
              <div key={idx} className="space-y-1.5 rounded-lg border border-slate-200 p-2.5">
                <select
                  value={r.field}
                  onChange={(e) => {
                    const next = [...(cfg.rules || [])];
                    next[idx] = { ...r, field: e.target.value };
                    updateCfg({ rules: next });
                  }}
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                >
                  {ALLOWLISTED_FIELD_OPTIONS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                  {customFields.map((cf) => (
                    <option key={cf.fieldKey} value={`custom:${cf.fieldKey}`}>
                      Custom: {cf.label}
                    </option>
                  ))}
                </select>

                <select
                  value={r.operator}
                  onChange={(e) => {
                    const next = [...(cfg.rules || [])];
                    next[idx] = { ...r, operator: e.target.value };
                    updateCfg({ rules: next });
                  }}
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                >
                  {OPERATOR_OPTIONS.map((op) => (
                    <option key={op.value} value={op.value}>
                      {op.label}
                    </option>
                  ))}
                </select>

                {!['is_empty', 'is_not_empty', 'has_open_follow_up', 'no_open_follow_up', 'has_customer_response', 'no_customer_response'].includes(r.operator) && (
                  <input
                    type="text"
                    value={r.value || ''}
                    onChange={(e) => {
                      const next = [...(cfg.rules || [])];
                      next[idx] = { ...r, value: e.target.value };
                      updateCfg({ rules: next });
                    }}
                    placeholder="Comparison value..."
                    className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                )}
              </div>
            ))}

            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                updateCfg({
                  rules: [
                    ...(cfg.rules || []),
                    { field: 'lead.priority', operator: 'equals', value: 'HIGH' },
                  ],
                })
              }
            >
              + Add Condition Rule
            </Button>
          </div>
        )}

        {/* WAIT CONFIG */}
        {node.kind === 'WAIT' && (
          <div className="space-y-2.5 border-t border-slate-100 pt-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-700">Wait Mode</label>
              <select
                value={cfg.waitMode || 'DURATION'}
                onChange={(e) => updateCfg({ waitMode: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                <option value="DURATION">Fixed Duration</option>
                <option value="UNTIL_RESPONSE">Until Customer Response (with timeout)</option>
              </select>
            </div>

            {(cfg.waitMode || 'DURATION') === 'DURATION' ? (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-600">Days</label>
                  <input
                    type="number"
                    min={0}
                    max={180}
                    value={cfg.days ?? 1}
                    onChange={(e) => updateCfg({ days: Number(e.target.value) || 0 })}
                    className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600">Hours</label>
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={cfg.hours ?? 0}
                    onChange={(e) => updateCfg({ hours: Number(e.target.value) || 0 })}
                    className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] text-slate-600">Max Timeout (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={cfg.maxTimeoutDays ?? 3}
                  onChange={(e) => updateCfg({ maxTimeoutDays: Number(e.target.value) || 3 })}
                  className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs"
                />
              </div>
            )}
          </div>
        )}

        {/* ACTION CONFIG */}
        {node.kind === 'ACTION' && node.subtype === 'CREATE_FOLLOW_UP_TASK' && (
          <div className="space-y-2.5 border-t border-slate-100 pt-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-700">Task Title</label>
              <input
                type="text"
                value={cfg.title || ''}
                onChange={(e) => updateCfg({ title: e.target.value })}
                className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600">Task Type</label>
                <select
                  value={cfg.taskType || 'FOLLOW_UP'}
                  onChange={(e) => updateCfg({ taskType: e.target.value })}
                  className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                >
                  <option value="FOLLOW_UP">Follow-up</option>
                  <option value="CALL">Call</option>
                  <option value="EMAIL">Email</option>
                  <option value="MEETING">Meeting</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-600">Priority</label>
                <select
                  value={cfg.priority || 'MEDIUM'}
                  onChange={(e) => updateCfg({ priority: e.target.value })}
                  className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Due In (Days)</label>
              <input
                type="number"
                min={0}
                max={180}
                value={cfg.dueInDays ?? 1}
                onChange={(e) => updateCfg({ dueInDays: Number(e.target.value) || 0 })}
                className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600">Assign To (Optional)</label>
              <select
                value={cfg.assignedUserId || ''}
                onChange={(e) => updateCfg({ assignedUserId: e.target.value || '' })}
                className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="">Lead / Record Owner</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {node.kind === 'ACTION' && node.subtype === 'CHANGE_LEAD_STAGE' && (
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <label className="block text-[11px] font-medium text-slate-700">Target Stage</label>
            <select
              value={cfg.targetStage || ''}
              onChange={(e) => updateCfg({ targetStage: e.target.value })}
              className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              <option value="">Select stage...</option>
              {stages.map((s) => (
                <option key={s.stageKey} value={s.stageKey}>
                  {s.label} ({s.stageKey})
                </option>
              ))}
            </select>
          </div>
        )}

        {node.kind === 'ACTION' &&
          (node.subtype === 'NOTIFY_LEAD_OWNER' ||
            node.subtype === 'NOTIFY_MANAGER' ||
            node.subtype === 'CREATE_INTERNAL_NOTIFICATION') && (
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <label className="block text-[11px] font-medium text-slate-700">Notification Message</label>
              <textarea
                rows={3}
                value={cfg.message || ''}
                onChange={(e) => updateCfg({ message: e.target.value })}
                className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
              />
            </div>
          )}
      </div>
    </aside>
  );
}
