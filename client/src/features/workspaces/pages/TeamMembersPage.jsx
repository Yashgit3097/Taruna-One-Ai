import React, { useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import { Mail, RefreshCw, Trash2, UserPlus, Users } from 'lucide-react';
import { Alert } from '../../../components/feedback/Alert.jsx';
import { EmptyState } from '../../../components/feedback/EmptyState.jsx';
import { Spinner } from '../../../components/feedback/Spinner.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Card } from '../../../components/ui/Card.jsx';
import { useCurrentUser } from '../../auth/hooks/useAuth.js';
import { InviteMemberModal } from '../components/InviteMemberModal.jsx';
import {
  useRemoveMemberMutation,
  useResendInvitationMutation,
  useRevokeInvitationMutation,
  useUpdateMemberRoleMutation,
  useWorkspaceInvitations,
  useWorkspaceMembers,
} from '../hooks/useWorkspaces.js';

const ROLE_TONE = {
  OWNER: 'brand',
  ADMIN: 'success',
  MANAGER: 'warning',
  MEMBER: 'neutral',
};

const INVITE_STATUS_TONE = {
  PENDING: 'warning',
  ACCEPTED: 'success',
  REVOKED: 'danger',
  EXPIRED: 'neutral',
};

export function TeamMembersPage() {
  const { workspaceId } = useParams();
  const { workspace } = useOutletContext();
  const { data: currentUser } = useCurrentUser();

  const permissions = workspace.membership?.permissions || [];
  const canInvite = permissions.includes('invitations.create');
  const canReadInvitations = permissions.includes('invitations.read');
  const canRevokeInvitation = permissions.includes('invitations.revoke');
  const canUpdateRole = permissions.includes('members.update_role');
  const canRemoveMember = permissions.includes('members.remove');

  const { data: members, isLoading: membersLoading, error: membersError } = useWorkspaceMembers(workspaceId);
  const { data: invitations, isLoading: invitationsLoading } = useWorkspaceInvitations(
    workspaceId,
    canReadInvitations
  );

  const updateRoleMutation = useUpdateMemberRoleMutation(workspaceId);
  const removeMemberMutation = useRemoveMemberMutation(workspaceId);
  const resendInvitationMutation = useResendInvitationMutation(workspaceId);
  const revokeInvitationMutation = useRevokeInvitationMutation(workspaceId);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const handleRoleChange = async (memberId, role) => {
    setActionError('');
    setActionMessage('');
    try {
      await updateRoleMutation.mutateAsync({ memberId, role });
      setActionMessage('Member role updated.');
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleRemoveMember = async (memberId, memberName) => {
    setActionError('');
    setActionMessage('');
    try {
      await removeMemberMutation.mutateAsync(memberId);
      setActionMessage(`${memberName} was removed from the workspace.`);
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleResend = async (invitationId) => {
    setActionError('');
    setActionMessage('');
    try {
      const res = await resendInvitationMutation.mutateAsync(invitationId);
      setActionMessage(
        res.devAcceptUrl
          ? `Invitation resent. Dev link: ${res.devAcceptUrl}`
          : 'Invitation resent.'
      );
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleRevoke = async (invitationId) => {
    setActionError('');
    setActionMessage('');
    try {
      await revokeInvitationMutation.mutateAsync(invitationId);
      setActionMessage('Invitation revoked.');
    } catch (err) {
      setActionError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Team Members</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage who has access to {workspace.name} and their permissions.
          </p>
        </div>
        {canInvite && (
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Invite member
          </Button>
        )}
      </div>

      {actionError && <Alert variant="error">{actionError}</Alert>}
      {actionMessage && <Alert variant="success">{actionMessage}</Alert>}

      {/* Active Members */}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Members</h2>
        </div>

        {membersLoading ? (
          <Spinner label="Loading team members..." />
        ) : membersError ? (
          <div className="p-5">
            <Alert variant="error">{membersError.message}</Alert>
          </div>
        ) : !members || members.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={Users} title="No members found" />
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {members.map((member) => {
              const isSelf = member.user.id === currentUser?.id;
              const isOwner = member.role === 'OWNER';
              const canEditThisMember = !isSelf && !isOwner;

              return (
                <div
                  key={member.id}
                  className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {member.user.name}
                      </p>
                      {isSelf && <Badge tone="neutral">You</Badge>}
                      <Badge tone={ROLE_TONE[member.role] || 'neutral'}>{member.role}</Badge>
                      <Badge tone={member.status === 'ACTIVE' ? 'success' : 'warning'}>
                        {member.status}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">{member.user.email}</p>
                  </div>

                  {canEditThisMember && (canUpdateRole || canRemoveMember) && (
                    <div className="flex items-center gap-2">
                      {canUpdateRole && (
                        <select
                          aria-label={`Role for ${member.user.name}`}
                          value={member.role}
                          disabled={updateRoleMutation.isPending}
                          onChange={(e) => handleRoleChange(member.id, e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-slate-900 focus:outline-none"
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="MANAGER">MANAGER</option>
                          <option value="MEMBER">MEMBER</option>
                        </select>
                      )}
                      {canRemoveMember && (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Remove ${member.user.name}`}
                          disabled={removeMemberMutation.isPending}
                          onClick={() => handleRemoveMember(member.id, member.user.name)}
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Invitations */}
      {canReadInvitations && (
        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Invitations</h2>
          </div>

          {invitationsLoading ? (
            <Spinner label="Loading invitations..." />
          ) : !invitations || invitations.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={Mail}
                title="No invitations yet"
                description="Invite employees by email to collaborate in this workspace."
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {invitations.map((inv) => {
                const isPending = inv.status === 'PENDING';
                return (
                  <div
                    key={inv.id}
                    className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-slate-900">{inv.email}</p>
                        <Badge tone={ROLE_TONE[inv.role] || 'neutral'}>{inv.role}</Badge>
                        <Badge tone={INVITE_STATUS_TONE[inv.status] || 'neutral'}>
                          {inv.status}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Expires {new Date(inv.expiresAt).toLocaleDateString()}
                      </p>
                    </div>

                    {isPending && (canInvite || canRevokeInvitation) && (
                      <div className="flex items-center gap-2">
                        {canInvite && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={resendInvitationMutation.isPending}
                            onClick={() => handleResend(inv.id)}
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Resend
                          </Button>
                        )}
                        {canRevokeInvitation && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={revokeInvitationMutation.isPending}
                            onClick={() => handleRevoke(inv.id)}
                            className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          >
                            Revoke
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      <InviteMemberModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        workspaceId={workspaceId}
      />
    </div>
  );
}
