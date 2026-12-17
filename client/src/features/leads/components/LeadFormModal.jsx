import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { useContacts } from '../../contacts/hooks/useContacts.js';
import { DynamicFieldForm } from '../../crmConfig/components/DynamicFieldsSection.jsx';
import { useWorkspaceCrmConfig } from '../../crmConfig/hooks/useCrmConfig.js';
import { LEAD_PRIORITIES, LEAD_SOURCES, LEAD_STATUSES } from '../constants/leadOptions.js';
import { useCreateLeadMutation, useUpdateLeadMutation } from '../hooks/useLeads.js';

function toDateInput(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function toFormState(lead) {
  return {
    title: lead?.title || '',
    contactId: lead?.contactId || '',
    companyName: lead?.companyName || '',
    email: lead?.email || '',
    phone: lead?.phone || '',
    source: lead?.source || 'Website',
    status: lead?.status || 'NEW',
    estimatedValue: lead?.estimatedValue !== undefined ? String(lead.estimatedValue) : '0',
    priority: lead?.priority || 'MEDIUM',
    assignedTo: lead?.assignedTo || '',
    expectedClosingDate: toDateInput(lead?.expectedClosingDate),
    description: lead?.description || '',
    customFields: lead?.customFields || {},
  };
}

export function LeadFormModal({
  open,
  onClose,
  workspaceId,
  lead = null,
  members = [],
  canAssign = true,
  currency = 'INR',
}) {
  if (!open) return null;

  return (
    <LeadFormModalContent
      key={lead?.id || 'new'}
      onClose={onClose}
      workspaceId={workspaceId}
      lead={lead}
      members={members}
      canAssign={canAssign}
      currency={currency}
    />
  );
}

function LeadFormModalContent({
  onClose,
  workspaceId,
  lead,
  members,
  canAssign,
  currency,
}) {
  const isEdit = Boolean(lead?.id);
  const createMutation = useCreateLeadMutation(workspaceId);
  const updateMutation = useUpdateLeadMutation(workspaceId, lead?.id);
  const activeMutation = isEdit ? updateMutation : createMutation;

  const { data: contactsData } = useContacts(workspaceId, { limit: 100 });
  const { data: crmConfig } = useWorkspaceCrmConfig(workspaceId);
  const contacts = contactsData?.items || [];
  const stageOptions =
    crmConfig?.leadStages?.filter((s) => s.isActive !== false) ||
    LEAD_STATUSES.map((s) => ({ stageKey: s, label: s }));

  const [form, setForm] = useState(() => toFormState(lead));
  const [errors, setErrors] = useState({});

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (form.title.trim().length < 2) {
      nextErrors.title = 'Lead title must be at least 2 characters';
    }
    if (Number(form.estimatedValue) < 0 || Number.isNaN(Number(form.estimatedValue))) {
      nextErrors.estimatedValue = 'Estimated value must be 0 or greater';
    }
    if (form.email.trim() && !form.email.includes('@')) {
      nextErrors.email = 'Please enter a valid email address';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      title: form.title.trim(),
      contactId: form.contactId || null,
      companyName: form.companyName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      source: form.source,
      status: form.status,
      estimatedValue: Number(form.estimatedValue || 0),
      priority: form.priority,
      ...(canAssign ? { assignedTo: form.assignedTo || null } : {}),
      expectedClosingDate: form.expectedClosingDate || null,
      description: form.description.trim(),
      customFields: form.customFields || {},
    };

    try {
      await activeMutation.mutateAsync(payload);
      onClose();
    } catch {
      // handled by activeMutation.error
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="lead-modal-title" className="text-lg font-semibold text-slate-900">
              {isEdit ? 'Edit lead' : 'Add lead'}
            </h2>
            <p className="text-xs text-slate-500">
              {isEdit
                ? 'Update deal details, stage, and assignment.'
                : 'Capture a new sales opportunity in this workspace.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5" noValidate>
          <div className="space-y-5">
            {activeMutation.error && (
              <Alert variant="error">{activeMutation.error.message}</Alert>
            )}

            <Input
              name="title"
              label="Lead title"
              required
              placeholder="e.g. Annual Fleet Software License"
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
              error={errors.title || activeMutation.error?.details?.title}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                name="contactId"
                label="Related contact (optional)"
                value={form.contactId}
                onChange={(e) => setField('contactId', e.target.value)}
              >
                <option value="">No linked contact</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} {c.companyName ? `(${c.companyName})` : ''}
                  </option>
                ))}
              </Select>

              <Input
                name="companyName"
                label="Company name"
                placeholder="Mehta Logistics Pvt Ltd"
                value={form.companyName}
                onChange={(e) => setField('companyName', e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                name="email"
                type="email"
                label="Email"
                placeholder="contact@company.com"
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                error={errors.email}
              />
              <Input
                name="phone"
                type="tel"
                label="Phone"
                placeholder="+91 98200 11223"
                value={form.phone}
                onChange={(e) => setField('phone', e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Select
                name="status"
                label="Stage"
                value={form.status}
                onChange={(e) => setField('status', e.target.value)}
              >
                {stageOptions.map((s) => (
                  <option key={s.stageKey} value={s.stageKey}>
                    {s.label}
                  </option>
                ))}
              </Select>

              <Select
                name="priority"
                label="Priority"
                value={form.priority}
                onChange={(e) => setField('priority', e.target.value)}
              >
                {LEAD_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>

              <Select
                name="source"
                label="Lead source"
                value={form.source}
                onChange={(e) => setField('source', e.target.value)}
              >
                {LEAD_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                name="estimatedValue"
                type="number"
                min="0"
                step="1"
                label={`Estimated value (${currency})`}
                value={form.estimatedValue}
                onChange={(e) => setField('estimatedValue', e.target.value)}
                error={errors.estimatedValue}
              />

              <Input
                name="expectedClosingDate"
                type="date"
                label="Expected closing date"
                value={form.expectedClosingDate}
                onChange={(e) => setField('expectedClosingDate', e.target.value)}
              />

              <Select
                name="assignedTo"
                label="Assigned employee"
                disabled={!canAssign}
                value={form.assignedTo}
                onChange={(e) => setField('assignedTo', e.target.value)}
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.user.id} value={m.user.id}>
                    {m.user.name} ({m.role})
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="lead-description" className="block text-sm font-medium text-slate-700">
                Description
              </label>
              <textarea
                id="lead-description"
                rows={3}
                placeholder="Deal requirements, scope, or next steps..."
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
              />
            </div>

            <DynamicFieldForm
              fields={crmConfig?.leadFields || []}
              values={form.customFields || {}}
              onChange={(next) => setField('customFields', next)}
              errors={activeMutation.error?.details || {}}
              disabled={activeMutation.isPending}
            />
          </div>

          <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={onClose} disabled={activeMutation.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={activeMutation.isPending}>
              {isEdit ? 'Save changes' : 'Create lead'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
