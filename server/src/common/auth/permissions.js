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
  CONTACTS_READ: 'contacts.read',
  CONTACTS_CREATE: 'contacts.create',
  CONTACTS_UPDATE: 'contacts.update',
  CONTACTS_DELETE: 'contacts.delete',
  LEADS_READ: 'leads.read',
  LEADS_CREATE: 'leads.create',
  LEADS_UPDATE: 'leads.update',
  LEADS_DELETE: 'leads.delete',
  LEADS_CHANGE_STATUS: 'leads.change_status',
  LEADS_ASSIGN: 'leads.assign',
  TASKS_READ: 'tasks.read',
  TASKS_CREATE: 'tasks.create',
  TASKS_UPDATE: 'tasks.update',
  TASKS_DELETE: 'tasks.delete',
  TASKS_ASSIGN: 'tasks.assign',
  TASKS_CHANGE_STATUS: 'tasks.change_status',
  TASKS_COMPLETE: 'tasks.complete',
  TASKS_RESCHEDULE: 'tasks.reschedule',
  NOTIFICATIONS_READ: 'notifications.read',
  NOTIFICATIONS_UPDATE: 'notifications.update',
});

export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.OWNER]: new Set(Object.values(PERMISSIONS)),
  [ROLES.ADMIN]: new Set(Object.values(PERMISSIONS)),
  [ROLES.MANAGER]: new Set([
    PERMISSIONS.WORKSPACE_READ,
    PERMISSIONS.MEMBERS_READ,
    PERMISSIONS.CONTACTS_READ,
    PERMISSIONS.CONTACTS_CREATE,
    PERMISSIONS.CONTACTS_UPDATE,
    PERMISSIONS.LEADS_READ,
    PERMISSIONS.LEADS_CREATE,
    PERMISSIONS.LEADS_UPDATE,
    PERMISSIONS.LEADS_CHANGE_STATUS,
    PERMISSIONS.LEADS_ASSIGN,
    PERMISSIONS.TASKS_READ,
    PERMISSIONS.TASKS_CREATE,
    PERMISSIONS.TASKS_UPDATE,
    PERMISSIONS.TASKS_ASSIGN,
    PERMISSIONS.TASKS_CHANGE_STATUS,
    PERMISSIONS.TASKS_COMPLETE,
    PERMISSIONS.TASKS_RESCHEDULE,
    PERMISSIONS.NOTIFICATIONS_READ,
    PERMISSIONS.NOTIFICATIONS_UPDATE,
  ]),
  [ROLES.MEMBER]: new Set([
    PERMISSIONS.WORKSPACE_READ,
    PERMISSIONS.MEMBERS_READ,
    PERMISSIONS.CONTACTS_READ,
    PERMISSIONS.CONTACTS_CREATE,
    PERMISSIONS.CONTACTS_UPDATE,
    PERMISSIONS.LEADS_READ,
    PERMISSIONS.LEADS_CREATE,
    PERMISSIONS.LEADS_UPDATE,
    PERMISSIONS.LEADS_CHANGE_STATUS,
    PERMISSIONS.TASKS_READ,
    PERMISSIONS.TASKS_CREATE,
    PERMISSIONS.TASKS_UPDATE,
    PERMISSIONS.TASKS_CHANGE_STATUS,
    PERMISSIONS.TASKS_COMPLETE,
    PERMISSIONS.TASKS_RESCHEDULE,
    PERMISSIONS.NOTIFICATIONS_READ,
    PERMISSIONS.NOTIFICATIONS_UPDATE,
  ]),
});

export function hasPermission(role, permission) {
  const perms = ROLE_PERMISSIONS[role];
  return Boolean(perms && perms.has(permission));
}

export function getPermissionsForRole(role) {
  const perms = ROLE_PERMISSIONS[role];
  return perms ? Array.from(perms) : [];
}
