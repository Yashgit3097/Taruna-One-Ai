import { and, eq } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import {
  workspaceCrmFields,
  workspaceLeadStages,
  workspaceMembers,
} from '../../../database/schema/index.js';
import { DEFAULT_LEAD_STAGES } from '../../crmConfig/constants/industryProfiles.js';
import { AUTOMATION_TRIGGERS } from '../constants/automationDefaults.js';
import {
  ALLOWLISTED_CONDITION_FIELDS,
  CONDITION_OPERATORS,
  WORKFLOW_ACTION_SUBTYPES,
  WORKFLOW_NODE_KINDS,
} from '../constants/workflowSchema.js';

export const workflowValidationService = {
  async validateWorkflow({ workspaceId, definition }) {
    const errors = [];
    const warnings = [];

    if (!definition || !Array.isArray(definition.nodes) || !Array.isArray(definition.edges)) {
      return {
        valid: false,
        errors: ['Workflow definition must include nodes and edges arrays.'],
        warnings: [],
      };
    }

    const { nodes, edges } = definition;
    if (nodes.length === 0) {
      errors.push('Workflow must contain at least one trigger node.');
      return { valid: false, errors, warnings };
    }
    if (nodes.length > 50) {
      errors.push('Workflow cannot exceed 50 nodes.');
    }

    const nodeMap = new Map();
    for (const n of nodes) {
      if (!n.id || !WORKFLOW_NODE_KINDS.includes(n.kind)) {
        errors.push(`Invalid node kind "${n.kind}" on node "${n.id || 'unknown'}".`);
        continue;
      }
      if (nodeMap.has(n.id)) {
        errors.push(`Duplicate node ID "${n.id}".`);
      }
      nodeMap.set(n.id, n);
    }

    const triggers = nodes.filter((n) => n.kind === 'TRIGGER');
    if (triggers.length !== 1) {
      errors.push('Workflow must have exactly one Trigger node as the entry point.');
    } else if (!AUTOMATION_TRIGGERS.includes(triggers[0].subtype)) {
      errors.push(`Unsupported trigger type "${triggers[0].subtype}".`);
    }

    // Load workspace metadata for reference validation
    const [membersRows, stagesRows, customFieldsRows] = await Promise.all([
      db
        .select({ userId: workspaceMembers.userId })
        .from(workspaceMembers)
        .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.status, 'ACTIVE'))),
      db
        .select({ stageKey: workspaceLeadStages.stageKey })
        .from(workspaceLeadStages)
        .where(eq(workspaceLeadStages.workspaceId, workspaceId)),
      db
        .select({ entityType: workspaceCrmFields.entityType, fieldKey: workspaceCrmFields.fieldKey })
        .from(workspaceCrmFields)
        .where(and(eq(workspaceCrmFields.workspaceId, workspaceId), eq(workspaceCrmFields.isActive, true))),
    ]);

    const activeUserIds = new Set(membersRows.map((m) => m.userId));
    const validStages = new Set(
      (stagesRows.length > 0 ? stagesRows : DEFAULT_LEAD_STAGES).map((s) => s.stageKey)
    );
    const activeCustomFieldKeys = new Set(customFieldsRows.map((f) => `custom:${f.fieldKey}`));

    // Validate edges
    const outgoingMap = new Map();
    for (const e of edges) {
      if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) {
        errors.push(`Connection "${e.id || ''}" references a missing node.`);
        continue;
      }
      if (e.source === e.target) {
        errors.push(`Self-loop detected on node "${e.source}".`);
      }
      if (!outgoingMap.has(e.source)) outgoingMap.set(e.source, []);
      outgoingMap.get(e.source).push(e);
    }

    // Cycle check (DFS) & reachability from trigger
    if (triggers.length === 1) {
      const visited = new Set();
      const visiting = new Set();
      let hasCycle = false;

      const dfs = (id) => {
        if (visiting.has(id)) {
          hasCycle = true;
          return;
        }
        if (visited.has(id)) return;
        visiting.add(id);
        const outs = outgoingMap.get(id) || [];
        for (const edge of outs) {
          dfs(edge.target);
        }
        visiting.delete(id);
        visited.add(id);
      };

      dfs(triggers[0].id);
      if (hasCycle) {
        errors.push('Workflow graph contains a circular loop. Remove cyclic connections.');
      }
      nodes.forEach((n) => {
        if (!visited.has(n.id)) {
          warnings.push(`Node "${n.label || n.id}" is unreachable from the trigger.`);
        }
      });
    }

    // Validate individual nodes
    for (const node of nodes) {
      const cfg = node.config || {};

      if (node.kind === 'CONDITION') {
        const outs = outgoingMap.get(node.id) || [];
        const hasYes = outs.some((e) => e.sourceHandle === 'yes');
        const hasNo = outs.some((e) => e.sourceHandle === 'no');
        if (!hasYes && !hasNo) {
          errors.push(`Condition "${node.label || node.id}" must connect at least one YES or NO branch.`);
        } else if (!hasYes || !hasNo) {
          warnings.push(`Condition "${node.label || node.id}" has an unconnected branch (will end automatically).`);
        }

        const rules = Array.isArray(cfg.rules) ? cfg.rules : [];
        if (rules.length === 0) {
          errors.push(`Condition "${node.label || node.id}" needs at least one condition rule.`);
        }
        for (const r of rules) {
          if (!CONDITION_OPERATORS.includes(r.operator)) {
            errors.push(`Invalid condition operator "${r.operator}".`);
          }
          const isAllowedCore = ALLOWLISTED_CONDITION_FIELDS.includes(r.field);
          const isAllowedCustom = activeCustomFieldKeys.has(r.field);
          if (!isAllowedCore && !isAllowedCustom) {
            errors.push(`Condition field "${r.field}" is not allowlisted or active in this workspace.`);
          }
        }
      }

      if (node.kind === 'WAIT') {
        const mode = cfg.waitMode || 'DURATION';
        if (mode === 'DURATION') {
          const totalHours = Number(cfg.days || 0) * 24 + Number(cfg.hours || 0);
          if (!Number.isFinite(totalHours) || totalHours <= 0 || totalHours > 24 * 180) {
            errors.push(`Wait node "${node.label || node.id}" must have a valid delay between 1 hour and 180 days.`);
          }
        } else if (mode === 'UNTIL_RESPONSE') {
          const timeoutDays = Number(cfg.maxTimeoutDays || 0);
          if (!Number.isFinite(timeoutDays) || timeoutDays < 1 || timeoutDays > 90) {
            errors.push(`Wait node "${node.label || node.id}" must specify maxTimeoutDays (1-90).`);
          }
        } else {
          errors.push(`Unsupported waitMode "${mode}".`);
        }
      }

      if (node.kind === 'ACTION') {
        if (!WORKFLOW_ACTION_SUBTYPES.includes(node.subtype)) {
          errors.push(`Unsupported action "${node.subtype}".`);
          continue;
        }
        if (node.subtype === 'CREATE_FOLLOW_UP_TASK' && !String(cfg.title || '').trim()) {
          errors.push(`Action "${node.label || node.id}" requires a follow-up task title.`);
        }
        if (
          (node.subtype === 'ASSIGN_LEAD' || (node.subtype === 'CREATE_FOLLOW_UP_TASK' && cfg.assignedUserId)) &&
          cfg.assignedUserId &&
          !activeUserIds.has(cfg.assignedUserId)
        ) {
          errors.push(`Action "${node.label || node.id}" references a user who is not an active workspace member.`);
        }
        if (node.subtype === 'CHANGE_LEAD_STAGE' && (!cfg.targetStage || !validStages.has(cfg.targetStage))) {
          errors.push(`Action "${node.label || node.id}" references an invalid lead stage "${cfg.targetStage || ''}".`);
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  },
};
