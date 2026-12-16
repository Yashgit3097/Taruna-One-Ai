import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../../../common/utils/response.js';
import { toWorkspaceDto } from '../mappers/workspaceMapper.js';
import { workspaceService } from '../services/workspaceService.js';

export const workspaceController = {
  create: asyncHandler(async (req, res) => {
    const workspace = await workspaceService.createWorkspace({
      userId: req.auth.user.id,
      ...req.body,
    });
    return sendCreated(res, { workspace }, 'Workspace created successfully');
  }),

  listMine: asyncHandler(async (req, res) => {
    const workspaces = await workspaceService.listUserWorkspaces(req.auth.user.id);
    return sendSuccess(res, { workspaces });
  }),

  getOne: asyncHandler(async (req, res) => {
    const workspace = toWorkspaceDto(req.workspace, req.membership);
    return sendSuccess(res, { workspace });
  }),

  update: asyncHandler(async (req, res) => {
    const workspace = await workspaceService.updateWorkspace(
      req.workspace.id,
      req.body,
      req.membership
    );
    return sendSuccess(res, { workspace }, 'Workspace settings updated');
  }),

  listMembers: asyncHandler(async (req, res) => {
    const members = await workspaceService.listMembers(req.workspace.id);
    return sendSuccess(res, { members });
  }),

  updateMemberRole: asyncHandler(async (req, res) => {
    const member = await workspaceService.updateMemberRole({
      workspaceId: req.workspace.id,
      memberId: req.params.memberId,
      newRole: req.body.role,
      actorMembership: req.membership,
    });
    return sendSuccess(res, { member }, 'Member role updated');
  }),

  removeMember: asyncHandler(async (req, res) => {
    await workspaceService.removeMember({
      workspaceId: req.workspace.id,
      memberId: req.params.memberId,
      actorMembership: req.membership,
    });
    return sendSuccess(res, null, 'Member removed from workspace');
  }),

  listInvitations: asyncHandler(async (req, res) => {
    const invitations = await workspaceService.listInvitations(req.workspace.id);
    return sendSuccess(res, { invitations });
  }),

  createInvitation: asyncHandler(async (req, res) => {
    const result = await workspaceService.createInvitation({
      workspace: req.workspace,
      actorUser: req.auth.user,
      email: req.body.email,
      role: req.body.role,
    });
    return sendCreated(res, result, 'Invitation sent');
  }),

  resendInvitation: asyncHandler(async (req, res) => {
    const result = await workspaceService.resendInvitation({
      workspace: req.workspace,
      invitationId: req.params.invitationId,
      actorUser: req.auth.user,
    });
    return sendSuccess(res, result, 'Invitation resent');
  }),

  revokeInvitation: asyncHandler(async (req, res) => {
    const invitation = await workspaceService.revokeInvitation({
      workspaceId: req.workspace.id,
      invitationId: req.params.invitationId,
    });
    return sendSuccess(res, { invitation }, 'Invitation revoked');
  }),

  previewInvitation: asyncHandler(async (req, res) => {
    const token = req.validatedQuery?.token ?? req.query.token;
    const preview = await workspaceService.previewInvitation(token);
    return sendSuccess(res, { invitation: preview });
  }),

  acceptInvitation: asyncHandler(async (req, res) => {
    const workspace = await workspaceService.acceptInvitation({
      rawToken: req.body.token,
      user: req.auth.user,
    });
    return sendSuccess(res, { workspace }, 'Invitation accepted');
  }),
};
