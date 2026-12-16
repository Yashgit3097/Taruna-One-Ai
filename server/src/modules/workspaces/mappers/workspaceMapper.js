import { getPermissionsForRole } from '../../../common/auth/permissions.js';

export function toWorkspaceDto(workspace, membership = null) {
  return {
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug,
    logoUrl: workspace.logoUrl ?? null,
    businessType: workspace.businessType ?? null,
    timezone: workspace.timezone,
    currency: workspace.currency,
    ownerId: workspace.ownerId,
    createdAt: workspace.createdAt,
    updatedAt: workspace.updatedAt,
    ...(membership
      ? {
          membership: {
            id: membership.id,
            role: membership.role,
            status: membership.status,
            joinedAt: membership.joinedAt,
            permissions: getPermissionsForRole(membership.role),
          },
        }
      : {}),
  };
}

export function toWorkspaceMemberDto(member, user) {
  return {
    id: member.id,
    workspaceId: member.workspaceId,
    userId: member.userId,
    role: member.role,
    status: member.status,
    joinedAt: member.joinedAt,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl ?? null,
    },
  };
}

export function getInvitationStatus(invitation) {
  if (invitation.acceptedAt) return 'ACCEPTED';
  if (invitation.revokedAt) return 'REVOKED';
  if (new Date(invitation.expiresAt).getTime() <= Date.now()) return 'EXPIRED';
  return 'PENDING';
}

export function toInvitationDto(invitation, invitedBy = null) {
  return {
    id: invitation.id,
    workspaceId: invitation.workspaceId,
    email: invitation.email,
    role: invitation.role,
    status: getInvitationStatus(invitation),
    expiresAt: invitation.expiresAt,
    acceptedAt: invitation.acceptedAt ?? null,
    revokedAt: invitation.revokedAt ?? null,
    createdAt: invitation.createdAt,
    ...(invitedBy
      ? {
          invitedBy: {
            id: invitedBy.id,
            name: invitedBy.name,
            email: invitedBy.email,
          },
        }
      : {}),
  };
}
