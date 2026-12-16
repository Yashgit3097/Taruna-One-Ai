import { Router } from 'express';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { workspaceController } from '../controllers/workspaceController.js';
import { requireWorkspacePermission } from '../middleware/requireWorkspacePermission.js';
import {
  acceptInvitationSchema,
  createInvitationSchema,
  createWorkspaceSchema,
  previewInvitationQuerySchema,
  updateMemberRoleSchema,
  updateWorkspaceSchema,
  workspaceInvitationParamsSchema,
  workspaceMemberParamsSchema,
} from '../validators/workspaceValidators.js';

const workspacesRouter = Router();

workspacesRouter.use(authenticate);

workspacesRouter.post('/', validate({ body: createWorkspaceSchema }), workspaceController.create);
workspacesRouter.get('/', workspaceController.listMine);

workspacesRouter.get(
  '/:workspaceId',
  requireWorkspacePermission(PERMISSIONS.WORKSPACE_READ),
  workspaceController.getOne
);
workspacesRouter.patch(
  '/:workspaceId',
  requireWorkspacePermission(PERMISSIONS.WORKSPACE_UPDATE),
  validate({ body: updateWorkspaceSchema }),
  workspaceController.update
);

// Members
workspacesRouter.get(
  '/:workspaceId/members',
  requireWorkspacePermission(PERMISSIONS.MEMBERS_READ),
  workspaceController.listMembers
);
workspacesRouter.patch(
  '/:workspaceId/members/:memberId/role',
  requireWorkspacePermission(PERMISSIONS.MEMBERS_UPDATE_ROLE),
  validate({ params: workspaceMemberParamsSchema, body: updateMemberRoleSchema }),
  workspaceController.updateMemberRole
);
workspacesRouter.delete(
  '/:workspaceId/members/:memberId',
  requireWorkspacePermission(PERMISSIONS.MEMBERS_REMOVE),
  validate({ params: workspaceMemberParamsSchema }),
  workspaceController.removeMember
);

// Invitations (workspace-scoped)
workspacesRouter.get(
  '/:workspaceId/invitations',
  requireWorkspacePermission(PERMISSIONS.INVITATIONS_READ),
  workspaceController.listInvitations
);
workspacesRouter.post(
  '/:workspaceId/invitations',
  requireWorkspacePermission(PERMISSIONS.INVITATIONS_CREATE),
  validate({ body: createInvitationSchema }),
  workspaceController.createInvitation
);
workspacesRouter.post(
  '/:workspaceId/invitations/:invitationId/resend',
  requireWorkspacePermission(PERMISSIONS.INVITATIONS_CREATE),
  validate({ params: workspaceInvitationParamsSchema }),
  workspaceController.resendInvitation
);
workspacesRouter.delete(
  '/:workspaceId/invitations/:invitationId',
  requireWorkspacePermission(PERMISSIONS.INVITATIONS_REVOKE),
  validate({ params: workspaceInvitationParamsSchema }),
  workspaceController.revokeInvitation
);

// Invitations (token-based)
const invitationsRouter = Router();
invitationsRouter.get(
  '/preview',
  validate({ query: previewInvitationQuerySchema }),
  workspaceController.previewInvitation
);
invitationsRouter.post(
  '/accept',
  authenticate,
  validate({ body: acceptInvitationSchema }),
  workspaceController.acceptInvitation
);

export { workspacesRouter as workspaceRoutes, invitationsRouter as invitationRoutes };
