import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { useContacts } from '../../contacts/hooks/useContacts.js';
import { useLeads } from '../../leads/hooks/useLeads.js';
import { TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES } from '../constants/taskOptions.js';
import { useCreateTaskMutation, useUpdateTaskMutation } from '../hooks/useTasks.js';

function splitDateTime(iso) {
  if (!iso) return { date: '', time: '' };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: '', time: '' };
  const pad = (n) => String(n).padStart(2, '0');
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

function combineDateTime(dateStr, timeStr) {
  if (!dateStr) return null;
  const time = timeStr || '09:00';
  const d = new Date(`${dateStr}T${time}:00`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function toFormState(task, defaults = {}) {
  const due = splitDateTime(task?.dueAt);
  const rem = splitDateTime(task?.reminderAt);
  return {
    title: task?.title || '',
    description: task?.description || '',
    taskType: task?.taskType || defaults.taskType || 'GENERAL',
    status: task?.status || 'TODO',
    priority: task?.priority || 'MEDIUM',
    assignedTo: task?.assignedTo || '',
    relatedEntityType:
      task?.relatedEntityType || defaults.relatedEntityType || 'NONE',
    relatedContactId: task?.relatedContactId || defaults.relatedContactId || '',
    relatedLeadId: task?.relatedLeadId || defaults.relatedLeadId || '',
    dueDate: due.date,
    dueTime: due.time,
    reminderDate: rem.date,
    reminderTime: rem.time,
    note: '',
  };
}

export function TaskFormModal({
  open,
  onClose,
  workspaceId,
  task = null,
  members = [],
  canAssign = true,
  defaults = {},
}) {
  if (!open) return null;

  return (
    <TaskFormModalContent
      key={task?.id || `new-${defaults.relatedContactId || defaults.relatedLeadId || 'gen'}`}
      onClose={onClose}
      workspaceId={workspaceId}
      task={task}
      members={members}
      canAssign={canAssign}
      defaults={defaults}
    />
  );
}

function TaskFormModalContent({ onClose, workspaceId, task, members, canAssign, defaults }) {
  const isEdit = Boolean(task?.id);
  const createMutation = useCreateTaskMutation(workspaceId);
  const updateMutation = useUpdateTaskMutation(workspaceId, task?.id);
  const activeMutation = isEdit ? updateMutation : createMutation;

  const { data: contactsData } = useContacts(workspaceId, { limit: 100 });
  const { data: leadsData } = useLeads(workspaceId, { limit: 100 });
  const contacts = contactsData?.items || [];
  const leads = leadsData?.items || [];

  const [form, setForm] = useState(() => toFormState(task, defaults));
  const [errors, setErrors] = useState({});

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (form.title.trim().length < 2) {
      nextErrors.title = 'Task title must be at least 2 characters';
    }
    const dueAt = combineDateTime(form.dueDate, form.dueTime);
    const reminderAt = combineDateTime(form.reminderDate, form.reminderTime);
    if (dueAt && reminderAt && new Date(reminderAt) > new Date(dueAt)) {
      nextErrors.reminder = 'Reminder cannot be after the due date/time';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      taskType: form.taskType,
      status: form.status,
      priority: form.priority,
      ...(canAssign ? { assignedTo: form.assignedTo || null } : {}),
      relatedEntityType: form.relatedEntityType,
      relatedContactId:
        form.relatedEntityType === 'CONTACT' ? form.relatedContactId || null : null,
      relatedLeadId: form.relatedEntityType === 'LEAD' ? form.relatedLeadId || null : null,
      dueAt,
      reminderAt,
      ...(!isEdit && form.note.trim() ? { note: form.note.trim() } : {}),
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
      aria-labelledby="task-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="task-modal-title" className="text-lg font-semibold text-slate-900">
              {isEdit ? 'Edit task' : 'New task'}
            </h2>
            <p className="text-xs text-slate-500">
              {isEdit
                ? 'Update task details, schedule, and reminder.'
                : 'Create an internal task or schedule a customer follow-up.'}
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
          <div className="space-y-4">
            {activeMutation.error && (
              <Alert variant="error">{activeMutation.error.message}</Alert>
            )}
            {errors.reminder && <Alert variant="error">{errors.reminder}</Alert>}

            <Input
              name="title"
              label="Task title"
              required
              placeholder="e.g. Call ABC Manufacturing regarding quotation"
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
              error={errors.title || activeMutation.error?.details?.title}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Select
                name="taskType"
                label="Task type"
                value={form.taskType}
                onChange={(e) => setField('taskType', e.target.value)}
              >
                {TASK_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace('_', ' ')}
                  </option>
                ))}
              </Select>

              <Select
                name="priority"
                label="Priority"
                value={form.priority}
                onChange={(e) => setField('priority', e.target.value)}
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>

              <Select
                name="status"
                label="Status"
                value={form.status}
                onChange={(e) => setField('status', e.target.value)}
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace('_', ' ')}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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

              <Select
                name="relatedEntityType"
                label="Related record type"
                value={form.relatedEntityType}
                onChange={(e) => setField('relatedEntityType', e.target.value)}
              >
                <option value="NONE">None (General task)</option>
                <option value="CONTACT">Contact</option>
                <option value="LEAD">Lead</option>
              </Select>
            </div>

            {form.relatedEntityType === 'CONTACT' && (
              <Select
                name="relatedContactId"
                label="Related contact"
                value={form.relatedContactId}
                onChange={(e) => setField('relatedContactId', e.target.value)}
              >
                <option value="">Select a contact...</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} {c.companyName ? `(${c.companyName})` : ''}
                  </option>
                ))}
              </Select>
            )}

            {form.relatedEntityType === 'LEAD' && (
              <Select
                name="relatedLeadId"
                label="Related lead"
                value={form.relatedLeadId}
                onChange={(e) => setField('relatedLeadId', e.target.value)}
              >
                <option value="">Select a lead...</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title} {l.companyName ? `(${l.companyName})` : ''}
                  </option>
                ))}
              </Select>
            )}

            {form.taskType === 'FOLLOW_UP' && form.relatedEntityType === 'NONE' && (
              <Alert variant="info">
                Tip: Link a Contact or Lead so this follow-up appears on their CRM timeline.
              </Alert>
            )}

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Input
                name="dueDate"
                type="date"
                label="Due date"
                value={form.dueDate}
                onChange={(e) => setField('dueDate', e.target.value)}
              />
              <Input
                name="dueTime"
                type="time"
                label="Due time"
                value={form.dueTime}
                onChange={(e) => setField('dueTime', e.target.value)}
              />
              <Input
                name="reminderDate"
                type="date"
                label="Reminder date"
                value={form.reminderDate}
                onChange={(e) => setField('reminderDate', e.target.value)}
              />
              <Input
                name="reminderTime"
                type="time"
                label="Reminder time"
                value={form.reminderTime}
                onChange={(e) => setField('reminderTime', e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="task-description" className="block text-sm font-medium text-slate-700">
                Description
              </label>
              <textarea
                id="task-description"
                rows={3}
                placeholder="Context, agenda, or instructions..."
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
              />
            </div>

            {!isEdit && (
              <Input
                name="note"
                label="Initial note (optional)"
                placeholder="Add an initial note to the activity log..."
                value={form.note}
                onChange={(e) => setField('note', e.target.value)}
              />
            )}
          </div>

          <div className="mt-6 flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={onClose} disabled={activeMutation.isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={activeMutation.isPending}>
              {isEdit ? 'Save changes' : 'Create task'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
