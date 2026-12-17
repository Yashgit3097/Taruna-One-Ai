import React, { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Select } from '../../../components/ui/Select.jsx';

const FIELD_TYPES = [
  'TEXT',
  'TEXTAREA',
  'NUMBER',
  'CURRENCY',
  'EMAIL',
  'PHONE',
  'URL',
  'DATE',
  'DATETIME',
  'BOOLEAN',
  'SELECT',
  'MULTI_SELECT',
  'CHECKBOX',
  'RADIO',
];

function slugKey(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);
}

function FieldListEditor({ title, fields, onChange }) {
  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState('TEXT');
  const [newOptions, setNewOptions] = useState('');

  const addField = () => {
    const label = newLabel.trim();
    if (!label) return;
    const key = slugKey(label) || `field_${fields.length + 1}`;
    const opts = ['SELECT', 'MULTI_SELECT', 'RADIO'].includes(newType)
      ? newOptions
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((v) => ({ value: v, label: v }))
      : [];

    onChange([
      ...fields,
      {
        fieldKey: key,
        label,
        fieldType: newType,
        options: opts,
        required: false,
        searchable: true,
        filterable: true,
        visibleInList: false,
        visibleInDetails: true,
        visibleInForm: true,
        displayOrder: fields.length,
        isActive: true,
      },
    ]);
    setNewLabel('');
    setNewOptions('');
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <span className="text-xs text-slate-500">{fields.length} fields</span>
      </div>

      {fields.length > 0 && (
        <ul className="space-y-2">
          {fields.map((f, idx) => (
            <li
              key={`${f.fieldKey}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <p className="font-medium text-slate-900">
                  {f.label}{' '}
                  <span className="font-mono text-[11px] text-slate-500">({f.fieldKey})</span>
                </p>
                <p className="text-slate-500">
                  {f.fieldType}
                  {f.options?.length > 0
                    ? ` · ${f.options.map((o) => o.label || o).join(', ')}`
                    : ''}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1 text-slate-600">
                  <input
                    type="checkbox"
                    checked={Boolean(f.required)}
                    onChange={(e) =>
                      onChange(
                        fields.map((item, i) =>
                          i === idx ? { ...item, required: e.target.checked } : item
                        )
                      )
                    }
                  />
                  Required
                </label>
                <button
                  type="button"
                  onClick={() => onChange(fields.filter((_, i) => i !== idx))}
                  className="text-slate-400 hover:text-rose-600"
                  title="Remove field"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-1 gap-2 border-t border-slate-200 pt-3 sm:grid-cols-4">
        <Input
          placeholder="New field label"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
        />
        <Select value={newType} onChange={(e) => setNewType(e.target.value)}>
          {FIELD_TYPES.map((ft) => (
            <option key={ft} value={ft}>
              {ft}
            </option>
          ))}
        </Select>
        <Input
          placeholder="Options (comma-separated)"
          disabled={!['SELECT', 'MULTI_SELECT', 'RADIO'].includes(newType)}
          value={newOptions}
          onChange={(e) => setNewOptions(e.target.value)}
        />
        <Button type="button" variant="secondary" onClick={addField}>
          <Plus className="h-4 w-4" />
          Add Field
        </Button>
      </div>
    </Card>
  );
}

export function CrmSetupReviewEditor({
  proposal,
  onChange,
  onApprove,
  approving = false,
  approveLabel = 'Approve & Create My CRM',
}) {
  const [newStageLabel, setNewStageLabel] = useState('');
  const [newActLabel, setNewActLabel] = useState('');

  const updateTerm = (key, val) => {
    onChange({
      ...proposal,
      terminology: { ...(proposal.terminology || {}), [key]: val },
    });
  };

  const addStage = () => {
    const label = newStageLabel.trim();
    if (!label) return;
    const stageKey = label
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40);
    onChange({
      ...proposal,
      leadStages: [
        ...(proposal.leadStages || []),
        {
          stageKey: stageKey || `STAGE_${(proposal.leadStages || []).length + 1}`,
          label,
          displayOrder: (proposal.leadStages || []).length,
          colour: '#334155',
          isDefault: false,
          isClosed: false,
          outcome: 'OPEN',
        },
      ],
    });
    setNewStageLabel('');
  };

  const addActivity = () => {
    const label = newActLabel.trim();
    if (!label) return;
    const activityKey = label
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40);
    onChange({
      ...proposal,
      activityTypes: [
        ...(proposal.activityTypes || []),
        {
          activityKey: activityKey || `ACT_${(proposal.activityTypes || []).length + 1}`,
          label,
          defaultDuration: 30,
          displayOrder: (proposal.activityTypes || []).length,
        },
      ],
    });
    setNewActLabel('');
  };

  return (
    <div className="space-y-6">
      <FieldListEditor
        title="Customer / Contact Fields"
        fields={proposal.contactFields || []}
        onChange={(contactFields) => onChange({ ...proposal, contactFields })}
      />

      <FieldListEditor
        title="Lead / Opportunity Fields"
        fields={proposal.leadFields || []}
        onChange={(leadFields) => onChange({ ...proposal, leadFields })}
      />

      <FieldListEditor
        title="Quotation / Commercial Fields"
        fields={proposal.quotationFields || []}
        onChange={(quotationFields) => onChange({ ...proposal, quotationFields })}
      />

      {/* Lead Pipeline Stages */}
      <Card className="p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900">Lead Pipeline Stages</h3>
        <ul className="space-y-2">
          {(proposal.leadStages || []).map((st, idx) => (
            <li
              key={`${st.stageKey}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-slate-500">{st.stageKey}</span>
                <input
                  type="text"
                  value={st.label}
                  onChange={(e) =>
                    onChange({
                      ...proposal,
                      leadStages: proposal.leadStages.map((s, i) =>
                        i === idx ? { ...s, label: e.target.value } : s
                      ),
                    })
                  }
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-900"
                />
                <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                  {st.outcome}
                </span>
              </div>
              {st.outcome === 'OPEN' && !st.isDefault && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...proposal,
                      leadStages: proposal.leadStages.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <Input
            placeholder="Add open stage (e.g. Site Visit)"
            value={newStageLabel}
            onChange={(e) => setNewStageLabel(e.target.value)}
          />
          <Button type="button" variant="secondary" onClick={addStage}>
            <Plus className="h-4 w-4" />
            Add Stage
          </Button>
        </div>
      </Card>

      {/* Activity Types & Terminology */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Follow-up &amp; Activity Types</h3>
          <ul className="space-y-2">
            {(proposal.activityTypes || []).map((act, idx) => (
              <li
                key={`${act.activityKey}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <span className="font-medium text-slate-900">{act.label}</span>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...proposal,
                      activityTypes: proposal.activityTypes.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Input
              placeholder="Add activity type (e.g. Site Visit)"
              value={newActLabel}
              onChange={(e) => setNewActLabel(e.target.value)}
            />
            <Button type="button" variant="secondary" onClick={addActivity}>
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Workspace Terminology</h3>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Contact (Singular)"
              value={proposal.terminology?.contactLabel || 'Contact'}
              onChange={(e) => updateTerm('contactLabel', e.target.value)}
            />
            <Input
              label="Contacts (Plural)"
              value={proposal.terminology?.contactsLabel || 'Contacts'}
              onChange={(e) => updateTerm('contactsLabel', e.target.value)}
            />
            <Input
              label="Lead (Singular)"
              value={proposal.terminology?.leadLabel || 'Lead'}
              onChange={(e) => updateTerm('leadLabel', e.target.value)}
            />
            <Input
              label="Leads (Plural)"
              value={proposal.terminology?.leadsLabel || 'Leads'}
              onChange={(e) => updateTerm('leadsLabel', e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              AI Copilot Business Context
            </label>
            <textarea
              rows={3}
              value={proposal.aiContext || ''}
              onChange={(e) => onChange({ ...proposal, aiContext: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button onClick={onApprove} disabled={approving}>
          <Check className="h-4 w-4" />
          {approving ? 'Saving CRM...' : approveLabel}
        </Button>
      </div>
    </div>
  );
}
