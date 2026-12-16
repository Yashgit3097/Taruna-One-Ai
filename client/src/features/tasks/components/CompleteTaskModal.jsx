import React, { useState } from 'react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { useCompleteTaskMutation } from '../hooks/useTasks.js';

export function CompleteTaskModal({ open, onClose, workspaceId, task }) {
  const completeMutation = useCompleteTaskMutation(workspaceId);
  const [note, setNote] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await completeMutation.mutateAsync({
        taskId: task.id,
        completionNote: note.trim(),
      });
      setNote('');
      onClose();
    } catch {
      // handled by mutation.error
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Complete task"
      description={task ? `Record the outcome for "${task.title}".` : ''}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {completeMutation.error && (
          <Alert variant="error">{completeMutation.error.message}</Alert>
        )}

        <div className="space-y-1.5">
          <label htmlFor="completion-note" className="block text-sm font-medium text-slate-700">
            Completion note / outcome (optional)
          </label>
          <textarea
            id="completion-note"
            rows={3}
            placeholder="e.g. Called customer. Customer requested a quotation by Friday."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={completeMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={completeMutation.isPending}>
            Mark completed
          </Button>
        </div>
      </form>
    </Modal>
  );
}
