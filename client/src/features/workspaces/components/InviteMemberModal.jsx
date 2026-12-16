import React, { useState } from 'react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { useCreateInvitationMutation } from '../hooks/useWorkspaces.js';

export function InviteMemberModal({ open, onClose, workspaceId }) {
  const inviteMutation = useCreateInvitationMutation(workspaceId);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('MEMBER');
  const [emailError, setEmailError] = useState('');
  const [devAcceptUrl, setDevAcceptUrl] = useState('');

  const handleClose = () => {
    setEmail('');
    setRole('MEMBER');
    setEmailError('');
    setDevAcceptUrl('');
    inviteMutation.reset();
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setEmailError('Please enter a valid email address');
      return;
    }
    setEmailError('');

    try {
      const result = await inviteMutation.mutateAsync({
        email: email.trim(),
        role,
      });
      setDevAcceptUrl(result.devAcceptUrl || '');
      setEmail('');
    } catch {
      // handled by mutation.error
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Invite team member"
      description="Send an email invitation to join this workspace."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {inviteMutation.error && <Alert variant="error">{inviteMutation.error.message}</Alert>}
        {inviteMutation.isSuccess && (
          <Alert variant="success" title="Invitation created">
            <p>The invitation has been sent.</p>
            {devAcceptUrl && (
              <p className="mt-1 break-all text-xs">
                Dev invite link:{' '}
                <a href={devAcceptUrl} className="underline">
                  {devAcceptUrl}
                </a>
              </p>
            )}
          </Alert>
        )}

        <Input
          name="inviteEmail"
          type="email"
          label="Email address"
          placeholder="colleague@company.com"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={emailError}
        />

        <Select
          name="inviteRole"
          label="Role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="ADMIN">Admin — Manage workspace settings & members</option>
          <option value="MANAGER">Manager — Read workspace & team information</option>
          <option value="MEMBER">Member — Standard workspace access</option>
        </Select>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={handleClose}>
            Close
          </Button>
          <Button type="submit" loading={inviteMutation.isPending}>
            Send invitation
          </Button>
        </div>
      </form>
    </Modal>
  );
}
