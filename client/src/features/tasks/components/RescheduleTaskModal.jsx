import React, { useState } from 'react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { useRescheduleTaskMutation } from '../hooks/useTasks.js';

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
  const d = new Date(`${dateStr}T${timeStr || '09:00'}:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function RescheduleTaskModal({ open, onClose, workspaceId, task }) {
  if (!open || !task) return null;
  return (
    <RescheduleTaskModalContent
      key={task.id}
      open={open}
      onClose={onClose}
      workspaceId={workspaceId}
      task={task}
    />
  );
}

function RescheduleTaskModalContent({ open, onClose, workspaceId, task }) {
  const rescheduleMutation = useRescheduleTaskMutation(workspaceId);
  const due = splitDateTime(task.dueAt);
  const rem = splitDateTime(task.reminderAt);

  const [dueDate, setDueDate] = useState(due.date);
  const [dueTime, setDueTime] = useState(due.time);
  const [reminderDate, setReminderDate] = useState(rem.date);
  const [reminderTime, setReminderTime] = useState(rem.time);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const dueAt = combineDateTime(dueDate, dueTime);
    const reminderAt = combineDateTime(reminderDate, reminderTime);
    if (dueAt && reminderAt && new Date(reminderAt) > new Date(dueAt)) {
      setErrorMsg('Reminder time cannot be after due date/time.');
      return;
    }
    setErrorMsg('');
    try {
      await rescheduleMutation.mutateAsync({ taskId: task.id, dueAt, reminderAt });
      onClose();
    } catch {
      // handled by mutation.error
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Reschedule task"
      description={`Update due date and reminder for "${task.title}".`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {(errorMsg || rescheduleMutation.error) && (
          <Alert variant="error">{errorMsg || rescheduleMutation.error?.message}</Alert>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Input
            name="dueDate"
            type="date"
            label="Due date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <Input
            name="dueTime"
            type="time"
            label="Due time"
            value={dueTime}
            onChange={(e) => setDueTime(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            name="reminderDate"
            type="date"
            label="Reminder date"
            value={reminderDate}
            onChange={(e) => setReminderDate(e.target.value)}
          />
          <Input
            name="reminderTime"
            type="time"
            label="Reminder time"
            value={reminderTime}
            onChange={(e) => setReminderTime(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={rescheduleMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={rescheduleMutation.isPending}>
            Save schedule
          </Button>
        </div>
      </form>
    </Modal>
  );
}
