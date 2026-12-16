import { z } from 'zod';
import { getPermissionsForRole, hasPermission, MEMBER_STATUS } from '../../../common/auth/permissions.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../../common/errors/AppError.js';
import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { workspaceRepository } from '../repositories/workspaceRepository.js';

const uuidSchema = z.string().uuid('Invalid workspace ID');

/**
 * Resolves workspaceId from `x-workspace-id` header, `req.query.workspaceId`, or `req.body.workspaceId`
 * for top-level CRM collection endpoints (`/api/contacts`, `/api/leads`).
 */
export function requireWorkspaceContext(permission) {
  return asyncHandler(async (req, _res, next) => {
    const rawWorkspaceId =
      req.get('x-workspace-id') || req.query?.workspaceId || req.body?.workspaceId;

    const parsed = uuidSchema.safeParse(rawWorkspaceId);
    if (!parsed.success) {
      throw new BadRequestError('A valid workspace ID is required', undefined, 'WORKSPACE_REQUIRED');
    }

    const record = await workspaceRepository.findWorkspaceWithMembership(
      parsed.data,
      req.auth.user.id
    );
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

/**
 * Verifies that the authenticated user is an ACTIVE member of `workspaceId` with `permission`.
 * Used by single-record CRM services after loading the record from PostgreSQL.
 */
export async function assertWorkspaceAccess({ workspaceId, userId, permission, headerWorkspaceId }) {
  if (headerWorkspaceId && headerWorkspaceId !== workspaceId) {
    throw new NotFoundError('Resource not found');
  }

  const record = await workspaceRepository.findWorkspaceWithMembership(workspaceId, userId);
  if (!record) {
    throw new NotFoundError('Resource not found');
  }

  if (record.membership.status !== MEMBER_STATUS.ACTIVE) {
    throw new ForbiddenError('Your workspace membership is not active');
  }

  if (permission && !hasPermission(record.membership.role, permission)) {
    throw new ForbiddenError('You do not have permission to perform this action');
  }

  return record;
}
