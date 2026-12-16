import { z } from 'zod';
import { INVITABLE_ROLES } from '../../../common/auth/permissions.js';

const optionalUrl = z
  .string()
  .trim()
  .url('Logo URL must be a valid URL')
  .max(500)
  .optional()
  .or(z.literal(''));

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters').max(150),
  businessType: z.string().trim().max(100).optional().or(z.literal('')),
  timezone: z.string().trim().min(2).max(80).default('Asia/Kolkata'),
  currency: z.string().trim().min(3).max(10).default('INR'),
  logoUrl: optionalUrl,
});

export const updateWorkspaceSchema = z
  .object({
    name: z.string().trim().min(2, 'Workspace name must be at least 2 characters').max(150).optional(),
    businessType: z.string().trim().max(100).nullable().optional().or(z.literal('')),
    timezone: z.string().trim().min(2).max(80).optional(),
    currency: z.string().trim().min(3).max(10).optional(),
    logoUrl: optionalUrl.nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

export const createInvitationSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(255),
  role: z.enum(INVITABLE_ROLES, {
    error: 'Role must be ADMIN, MANAGER, or MEMBER',
  }),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(INVITABLE_ROLES, {
    error: 'Role must be ADMIN, MANAGER, or MEMBER',
  }),
});

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16, 'Invalid invitation token'),
});

export const workspaceMemberParamsSchema = z.object({
  workspaceId: z.string().uuid('Invalid workspace ID'),
  memberId: z.string().uuid('Invalid member ID'),
});

export const workspaceInvitationParamsSchema = z.object({
  workspaceId: z.string().uuid('Invalid workspace ID'),
  invitationId: z.string().uuid('Invalid invitation ID'),
});

export const previewInvitationQuerySchema = z.object({
  token: z.string().trim().min(16, 'Invalid invitation token'),
});
