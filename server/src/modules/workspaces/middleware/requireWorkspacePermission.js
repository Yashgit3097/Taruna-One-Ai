import { z } from 'zod';
import { getPermissionsForRole, hasPermission, MEMBER_STATUS } from '../../../common/auth/permissions.js';
import { ForbiddenError, NotFoundError } from '../../../common/errors/AppError.js';
import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { workspaceRepository } from '../repositories/workspaceRepository.js';

const uuidSchema = z.string().uuid('Invalid workspace ID');

/**
 * Resolves `:workspaceId`, verifies the authenticated user has an ACTIVE membership,
 * and enforces the required workspace permission.
 *
 * Returns 404 if the workspace does not exist or the user is not a member at all
 * (preventing cross-workspace ID enumeration), and 403 if the user is a member
 * whose status is not ACTIVE or who lacks the required permission.
 */
export function requireWorkspacePermission(permission) {
  return asyncHandler(async (req, _res, next) => {
    const parsedId = uuidSchema.safeParse(req.params.workspaceId);
    if (!parsedId.success) {
      throw new NotFoundError('Workspace not found');
    }

    const workspaceId = parsedId.data;
    const userId = req.auth.user.id;

    const record = await workspaceRepository.findWorkspaceWithMembership(workspaceId, userId);
    if (!record) {
      throw new NotFoundError('Workspace not found');
    }

    if (record.membership.status !== MEMBER_STATUS.ACTIVE) {
      throw new ForbiddenError('Your workspace membership is not active');
    }

    if (permission && !hasPermission(record.membership.role, permission)) {
      throw new ForbiddenError('You do not have permission to perform this action');
    }

    req.workspace = record.workspace;
    req.membership = {
      ...record.membership,
      permissions: getPermissionsForRole(record.membership.role),
    };

    next();
  });
}
