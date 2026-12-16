import { hasPermission } from '../../../common/auth/permissions.js';
import { actionToolDefinitions } from './actionTools.js';
import { readOnlyToolDefinitions } from './readOnlyTools.js';

const readOnlyMap = new Map(readOnlyToolDefinitions.map((t) => [t.name, t]));
const actionMap = new Map(actionToolDefinitions.map((t) => [t.name, t]));

export function getAuthorizedToolDeclarations(role) {
  const allowed = [];
  for (const tool of readOnlyToolDefinitions) {
    if (hasPermission(role, tool.permission)) {
      allowed.push(tool.declaration);
    }
  }
  for (const tool of actionToolDefinitions) {
    if (hasPermission(role, tool.permission)) {
      allowed.push(tool.declaration);
    }
  }
  return allowed;
}

export function getReadOnlyTool(name) {
  return readOnlyMap.get(name) || null;
}

export function getActionTool(name) {
  return actionMap.get(name) || null;
}
