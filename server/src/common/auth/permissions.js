export const ROLES = Object.freeze({
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  MEMBER: 'MEMBER',
});

export const INVITABLE_ROLES = Object.freeze([ROLES.ADMIN, ROLES.MANAGER, ROLES.MEMBER]);

export const MEMBER_STATUS = Object.freeze({
  ACTIVE: 'ACTIVE',
  INVITED: 'INVITED',
  SUSPENDED: 'SUSPENDED',
});

export const PERMISSIONS = Object.freeze({
  WORKSPACE_READ: 'workspace.read',
  WORKSPACE_UPDATE: 'workspace.update',
  MEMBERS_READ: 'members.read',
  MEMBERS_INVITE: 'members.invite',
  MEMBERS_UPDATE_ROLE: 'members.update_role',
  MEMBERS_REMOVE: 'members.remove',
  INVITATIONS_CREATE: 'invitations.create',
  INVITATIONS_READ: 'invitations.read',
  INVITATIONS_REVOKE: 'invitations.revoke',
});

export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.OWNER]: new Set(Object.values(PERMISSIONS)),
  [ROLES.ADMIN]: new Set([
    PERMISSIONS.WORKSPACE_READ,
    PERMISSIONS.WORKSPACE_UPDATE,
    PERMISSIONS.MEMBERS_READ,
    PERMISSIONS.MEMBERS_INVITE,
    PERMISSIONS.MEMBERS_UPDATE_ROLE,
    PERMISSIONS.MEMBERS_REMOVE,
    PERMISSIONS.INVITATIONS_CREATE,
    PERMISSIONS.INVITATIONS_READ,
    PERMISSIONS.INVITATIONS_REVOKE,
  ]),
  [ROLES.MANAGER]: new Set([PERMISSIONS.WORKSPACE_READ, PERMISSIONS.MEMBERS_READ]),
  [ROLES.MEMBER]: new Set([PERMISSIONS.WORKSPACE_READ, PERMISSIONS.MEMBERS_READ]),
});

export function hasPermission(role, permission) {
  const perms = ROLE_PERMISSIONS[role];
  return Boolean(perms && perms.has(permission));
}

export function getPermissionsForRole(role) {
  const perms = ROLE_PERMISSIONS[role];
  return perms ? Array.from(perms) : [];
}
