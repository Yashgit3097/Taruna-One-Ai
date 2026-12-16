import { env } from '../../../config/env.js';
import { db } from '../../../database/db.js';
import { generateRandomToken, hashToken, normalizeEmail } from '../../../common/auth/crypto.js';
import { devMailAdapter } from '../../../common/auth/mailAdapter.js';
import { MEMBER_STATUS, ROLES } from '../../../common/auth/permissions.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../../common/errors/AppError.js';
import { userRepository } from '../../users/repositories/userRepository.js';
import {
  getInvitationStatus,
  toInvitationDto,
  toWorkspaceDto,
  toWorkspaceMemberDto,
} from '../mappers/workspaceMapper.js';
import { workspaceRepository } from '../repositories/workspaceRepository.js';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function slugifyName(name) {
  const base = String(name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || 'workspace';
}

async function generateUniqueSlug(name, executor = db) {
  const base = slugifyName(name);
  const existing = await workspaceRepository.findBySlug(base, executor);
  if (!existing) return base;
  const suffix = generateRandomToken(3);
  return `${base}-${suffix}`;
}

export const workspaceService = {
  async createWorkspace({ userId, name, businessType, timezone, currency, logoUrl }) {
    const result = await db.transaction(async (tx) => {
      const slug = await generateUniqueSlug(name, tx);
      const workspace = await workspaceRepository.createWorkspace(
        {
          name: name.trim(),
          slug,
          businessType: businessType ? businessType.trim() : null,
          timezone,
          currency: currency.toUpperCase(),
          logoUrl: logoUrl ? logoUrl.trim() : null,
          ownerId: userId,
        },
        tx
      );

      const membership = await workspaceRepository.createMembership(
        {
          workspaceId: workspace.id,
          userId,
          role: ROLES.OWNER,
          status: MEMBER_STATUS.ACTIVE,
        },
        tx
      );

      return { workspace, membership };
    });

    return toWorkspaceDto(result.workspace, result.membership);
  },

  async listUserWorkspaces(userId) {
    const rows = await workspaceRepository.listUserWorkspaces(userId);
    return rows.map((row) => toWorkspaceDto(row.workspace, row.membership));
  },

  async updateWorkspace(workspaceId, patch, membership) {
    const cleanPatch = {};
    if (patch.name !== undefined) cleanPatch.name = patch.name.trim();
    if (patch.businessType !== undefined) {
      cleanPatch.businessType = patch.businessType ? patch.businessType.trim() : null;
    }
    if (patch.timezone !== undefined) cleanPatch.timezone = patch.timezone.trim();
    if (patch.currency !== undefined) cleanPatch.currency = patch.currency.trim().toUpperCase();
    if (patch.logoUrl !== undefined) {
      cleanPatch.logoUrl = patch.logoUrl ? patch.logoUrl.trim() : null;
    }

    const updated = await workspaceRepository.updateWorkspace(workspaceId, cleanPatch);
    if (!updated) {
      throw new NotFoundError('Workspace not found');
    }
    return toWorkspaceDto(updated, membership);
  },

  async listMembers(workspaceId) {
    const rows = await workspaceRepository.listMembers(workspaceId);
    return rows.map((row) => toWorkspaceMemberDto(row.member, row.user));
  },

  async updateMemberRole({ workspaceId, memberId, newRole, actorMembership }) {
    const target = await workspaceRepository.findMemberById(workspaceId, memberId);
    if (!target) {
      throw new NotFoundError('Workspace member not found');
    }

    if (target.member.id === actorMembership.id) {
      throw new ForbiddenError('You cannot change your own role');
    }

    if (target.member.role === ROLES.OWNER) {
      throw new ForbiddenError('The workspace Owner role cannot be changed');
    }

    if (newRole === ROLES.OWNER) {
      throw new ForbiddenError('Cannot assign OWNER role via member role update');
    }

    const updated = await workspaceRepository.updateMemberRole(workspaceId, memberId, newRole);
    return toWorkspaceMemberDto(updated, target.user);
  },

  async removeMember({ workspaceId, memberId, actorMembership }) {
    const target = await workspaceRepository.findMemberById(workspaceId, memberId);
    if (!target) {
      throw new NotFoundError('Workspace member not found');
    }

    if (target.member.role === ROLES.OWNER) {
      throw new ForbiddenError('The workspace Owner cannot be removed');
    }

    if (target.member.id === actorMembership.id) {
      throw new ForbiddenError('You cannot remove yourself from the workspace');
    }

    await workspaceRepository.deleteMember(workspaceId, memberId);
  },

  async listInvitations(workspaceId) {
    const rows = await workspaceRepository.listInvitations(workspaceId);
    return rows.map((row) => toInvitationDto(row.invitation, row.invitedBy));
  },

  async createInvitation({ workspace, actorUser, email, role }) {
    if (role === ROLES.OWNER) {
      throw new ForbiddenError('Cannot invite a member with the OWNER role');
    }

    const normalizedEmail = normalizeEmail(email);

    const existingUser = await userRepository.findByEmail(normalizedEmail);
    if (existingUser) {
      const existingMember = await workspaceRepository.findMemberByUserId(
        workspace.id,
        existingUser.id
      );
      if (existingMember) {
        throw new ConflictError(
          'This user is already a member of the workspace',
          'ALREADY_WORKSPACE_MEMBER'
        );
      }
    }

    const existingInvitations = await workspaceRepository.listInvitations(workspace.id);
    const activePending = existingInvitations.find(
      (row) =>
        row.invitation.email === normalizedEmail &&
        getInvitationStatus(row.invitation) === 'PENDING'
    );

    if (activePending) {
      throw new ConflictError(
        'A pending invitation already exists for this email',
        'INVITATION_ALREADY_EXISTS'
      );
    }

    const rawToken = generateRandomToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

    const invitation = await workspaceRepository.createInvitation({
      workspaceId: workspace.id,
      email: normalizedEmail,
      role,
      tokenHash,
      invitedByUserId: actorUser.id,
      expiresAt,
    });

    const acceptUrl = `${env.APP_BASE_URL}/invitations/accept?token=${rawToken}`;
    await devMailAdapter.sendWorkspaceInvitationEmail({
      to: normalizedEmail,
      workspaceName: workspace.name,
      role,
      inviterName: actorUser.name,
      acceptUrl,
    });

    return {
      invitation: toInvitationDto(invitation, actorUser),
      ...(env.isDev ? { devAcceptUrl: acceptUrl } : {}),
    };
  },

  async resendInvitation({ workspace, invitationId, actorUser }) {
    const invitation = await workspaceRepository.findInvitationById(workspace.id, invitationId);
    if (!invitation) {
      throw new NotFoundError('Invitation not found');
    }

    if (invitation.acceptedAt) {
      throw new BadRequestError('This invitation has already been accepted');
    }
    if (invitation.revokedAt) {
      throw new BadRequestError('This invitation has been revoked and cannot be resent');
    }

    const rawToken = generateRandomToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

    const updated = await workspaceRepository.updateInvitationToken(invitation.id, {
      tokenHash,
      expiresAt,
    });

    const acceptUrl = `${env.APP_BASE_URL}/invitations/accept?token=${rawToken}`;
    await devMailAdapter.sendWorkspaceInvitationEmail({
      to: updated.email,
      workspaceName: workspace.name,
      role: updated.role,
      inviterName: actorUser.name,
      acceptUrl,
    });

    return {
      invitation: toInvitationDto(updated, actorUser),
      ...(env.isDev ? { devAcceptUrl: acceptUrl } : {}),
    };
  },

  async revokeInvitation({ workspaceId, invitationId }) {
    const invitation = await workspaceRepository.findInvitationById(workspaceId, invitationId);
    if (!invitation) {
      throw new NotFoundError('Invitation not found');
    }

    if (invitation.acceptedAt) {
      throw new BadRequestError('Accepted invitations cannot be revoked');
    }

    if (invitation.revokedAt) {
      return toInvitationDto(invitation);
    }

    const updated = await workspaceRepository.revokeInvitation(workspaceId, invitationId);
    return toInvitationDto(updated);
  },

  async previewInvitation(rawToken) {
    const tokenHash = hashToken(rawToken);
    const row = await workspaceRepository.findInvitationByTokenHash(tokenHash);
    if (!row) {
      throw new NotFoundError('Invitation link is invalid', 'INVALID_INVITATION');
    }

    const status = getInvitationStatus(row.invitation);
    return {
      workspace: {
        id: row.workspace.id,
        name: row.workspace.name,
        businessType: row.workspace.businessType ?? null,
      },
      email: row.invitation.email,
      role: row.invitation.role,
      status,
      expiresAt: row.invitation.expiresAt,
    };
  },

  async acceptInvitation({ rawToken, user }) {
    const tokenHash = hashToken(rawToken);
    const row = await workspaceRepository.findInvitationByTokenHash(tokenHash);
    if (!row) {
      throw new NotFoundError('Invitation link is invalid', 'INVALID_INVITATION');
    }

    const { invitation, workspace } = row;
    const status = getInvitationStatus(invitation);

    if (status === 'ACCEPTED') {
      throw new BadRequestError('This invitation has already been accepted', undefined, 'INVITATION_ACCEPTED');
    }
    if (status === 'REVOKED') {
      throw new BadRequestError('This invitation has been revoked', undefined, 'INVITATION_REVOKED');
    }
    if (status === 'EXPIRED') {
      throw new BadRequestError('This invitation has expired', undefined, 'INVITATION_EXPIRED');
    }

    if (normalizeEmail(user.email) !== normalizeEmail(invitation.email)) {
      throw new ForbiddenError(
        `This invitation was sent to ${invitation.email}. Please sign in with that email address.`,
        'INVITATION_EMAIL_MISMATCH'
      );
    }

    const membership = await db.transaction(async (tx) => {
      const existingMember = await workspaceRepository.findMemberByUserId(
        workspace.id,
        user.id,
        tx
      );
      if (existingMember) {
        throw new ConflictError(
          'You are already a member of this workspace',
          'ALREADY_WORKSPACE_MEMBER'
        );
      }

      const createdMember = await workspaceRepository.createMembership(
        {
          workspaceId: workspace.id,
          userId: user.id,
          role: invitation.role,
          status: MEMBER_STATUS.ACTIVE,
        },
        tx
      );

      await workspaceRepository.markInvitationAccepted(invitation.id, tx);
      return createdMember;
    });

    return toWorkspaceDto(workspace, membership);
  },
};
