import { and, eq, inArray, isNull, lte, sql } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import {
  automationExecutions,
  contacts,
  crmActivities,
  leads,
  notifications,
  quotations,
  tasks,
  workspaceAutomationRules,
  workspaceMembers,
} from '../../../database/schema/index.js';
import { BadRequestError, NotFoundError } from '../../../common/errors/AppError.js';
import { workflowValidationService } from './workflowValidationService.js';

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

async function loadTargetEntity(workspaceId, entityType, entityId, executor = db) {
  if (!entityId) return null;
  if (entityType === 'LEAD') {
    const [row] = await executor
      .select()
      .from(leads)
      .where(and(eq(leads.id, entityId), eq(leads.workspaceId, workspaceId), isNull(leads.deletedAt)))
      .limit(1);
    return row || null;
  }
  if (entityType === 'CONTACT') {
    const [row] = await executor
      .select()
      .from(contacts)
      .where(and(eq(contacts.id, entityId), eq(contacts.workspaceId, workspaceId), isNull(contacts.deletedAt)))
      .limit(1);
    return row || null;
  }
  if (entityType === 'QUOTATION') {
    const [row] = await executor
      .select()
      .from(quotations)
      .where(and(eq(quotations.id, entityId), eq(quotations.workspaceId, workspaceId), isNull(quotations.deletedAt)))
      .limit(1);
    return row || null;
  }
  if (entityType === 'TASK') {
    const [row] = await executor
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, entityId), eq(tasks.workspaceId, workspaceId), isNull(tasks.deletedAt)))
      .limit(1);
    return row || null;
  }
  return null;
}

function getFieldValue(field, entityType, entity) {
  if (!entity) return null;
  if (field.startsWith('custom:')) {
    const key = field.slice('custom:'.length);
    return entity.customFields?.[key] ?? null;
  }
  const [prefix, prop] = field.split('.');
  if (prefix.toUpperCase() === entityType || prefix === 'lead' || prefix === 'contact' || prefix === 'quotation' || prefix === 'task') {
    return entity[prop] ?? null;
  }
  return entity[field] ?? null;
}

async function evaluateSingleRule({ rule, workspaceId, entityType, entityId, entity, executor = db }) {
  const { field, operator, value } = rule;

  if (operator === 'has_open_follow_up' || operator === 'no_open_follow_up') {
    const conds = [
      eq(tasks.workspaceId, workspaceId),
      isNull(tasks.deletedAt),
      inArray(tasks.status, ['TODO', 'IN_PROGRESS', 'WAITING']),
    ];
    if (entityType === 'LEAD') conds.push(eq(tasks.relatedLeadId, entityId));
    else if (entityType === 'CONTACT') conds.push(eq(tasks.relatedContactId, entityId));
    const [openTask] = await executor.select({ id: tasks.id }).from(tasks).where(and(...conds)).limit(1);
    const hasOpen = Boolean(openTask);
    return operator === 'has_open_follow_up' ? hasOpen : !hasOpen;
  }

  if (operator === 'has_customer_response' || operator === 'no_customer_response') {
    const status = entity?.status || '';
    const hasResp = ['VIEWED', 'NEGOTIATION', 'ACCEPTED', 'REJECTED'].includes(status);
    return operator === 'has_customer_response' ? hasResp : !hasResp;
  }

  const actual = getFieldValue(field, entityType, entity);
  const actualStr = actual === undefined || actual === null ? '' : String(actual);
  const targetStr = value === undefined || value === null ? '' : String(value);

  if (operator === 'is_empty') return actualStr.trim() === '';
  if (operator === 'is_not_empty') return actualStr.trim() !== '';
  if (operator === 'equals') return actualStr.toLowerCase() === targetStr.toLowerCase();
  if (operator === 'not_equals') return actualStr.toLowerCase() !== targetStr.toLowerCase();
  if (operator === 'contains') return actualStr.toLowerCase().includes(targetStr.toLowerCase());
  if (operator === 'not_contains') return !actualStr.toLowerCase().includes(targetStr.toLowerCase());
  if (operator === 'greater_than') return Number(actual) > Number(value);
  if (operator === 'less_than') return Number(actual) < Number(value);
  if (operator === 'before') return new Date(actual).getTime() < new Date(value).getTime();
  if (operator === 'after') return new Date(actual).getTime() > new Date(value).getTime();

  return false;
}

async function evaluateConditionNode({ node, workspaceId, entityType, entityId, entity, executor = db }) {
  const cfg = node.config || {};
  const rules = Array.isArray(cfg.rules) ? cfg.rules : [];
  if (rules.length === 0) return false;
  const logic = cfg.logic === 'OR' ? 'OR' : 'AND';

  for (const r of rules) {
    const ok = await evaluateSingleRule({ rule: r, workspaceId, entityType, entityId, entity, executor });
    if (logic === 'OR' && ok) return true;
    if (logic === 'AND' && !ok) return false;
  }
  return logic === 'AND';
}

function findNextNodeId(definition, nodeId, handle = 'next') {
  const edges = definition.edges || [];
  const match =
    edges.find((e) => e.source === nodeId && (e.sourceHandle || 'next') === handle) ||
    (handle === 'next' ? edges.find((e) => e.source === nodeId) : null);
  return match ? match.target : null;
}

async function executeActionNode({
  node,
  rule,
  workspaceId,
  entityType,
  entityId,
  entity,
  context,
  tx,
}) {
  const cfg = node.config || {};
  const subtype = node.subtype;
  const defaultAssignee =
    cfg.assignedUserId || entity?.assignedTo || context?.ownerUserId || rule.createdBy;

  if (subtype === 'CREATE_FOLLOW_UP_TASK') {
    const dueInDays = Math.max(0, Math.min(180, Number(cfg.dueInDays ?? 1)));
    const dueAt = new Date(Date.now() + dueInDays * MS_PER_DAY);
    const [taskRow] = await tx
      .insert(tasks)
      .values({
        workspaceId,
        title: String(cfg.title || `${rule.name} Follow-up`).slice(0, 200),
        description: cfg.description ? String(cfg.description).slice(0, 2000) : null,
        taskType: cfg.taskType || 'FOLLOW_UP',
        priority: cfg.priority || 'MEDIUM',
        status: 'TODO',
        assignedTo: defaultAssignee,
        createdBy: rule.createdBy,
        relatedLeadId: entityType === 'LEAD' ? entityId : entity?.leadId || context?.leadId || null,
        relatedContactId:
          entityType === 'CONTACT' ? entityId : entity?.contactId || context?.contactId || null,
        dueAt,
      })
      .returning();
    return { createdTaskId: taskRow.id, title: taskRow.title };
  }

  if (subtype === 'ASSIGN_LEAD' && entityType === 'LEAD' && cfg.assignedUserId) {
    await tx
      .update(leads)
      .set({ assignedTo: cfg.assignedUserId, updatedAt: new Date() })
      .where(and(eq(leads.id, entityId), eq(leads.workspaceId, workspaceId)));
    return { assignedTo: cfg.assignedUserId };
  }

  if (subtype === 'CHANGE_LEAD_PRIORITY' && entityType === 'LEAD' && cfg.priority) {
    await tx
      .update(leads)
      .set({ priority: cfg.priority, updatedAt: new Date() })
      .where(and(eq(leads.id, entityId), eq(leads.workspaceId, workspaceId)));
    return { priority: cfg.priority };
  }

  if (subtype === 'CHANGE_LEAD_STAGE' && entityType === 'LEAD' && cfg.targetStage) {
    await tx
      .update(leads)
      .set({ status: cfg.targetStage, updatedAt: new Date() })
      .where(and(eq(leads.id, entityId), eq(leads.workspaceId, workspaceId)));
    return { stage: cfg.targetStage };
  }

  if (
    subtype === 'CREATE_INTERNAL_NOTIFICATION' ||
    subtype === 'NOTIFY_LEAD_OWNER' ||
    subtype === 'NOTIFY_MANAGER'
  ) {
    let recipient = defaultAssignee;
    if (subtype === 'NOTIFY_MANAGER') {
      const [mgr] = await tx
        .select({ userId: workspaceMembers.userId })
        .from(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.workspaceId, workspaceId),
            eq(workspaceMembers.status, 'ACTIVE'),
            inArray(workspaceMembers.role, ['OWNER', 'ADMIN', 'MANAGER'])
          )
        )
        .limit(1);
      if (mgr) recipient = mgr.userId;
    }

    const dedupeKey = `wf:${rule.id}:${node.id}:${entityId}:${Date.now()}`.slice(0, 180);
    const [notif] = await tx
      .insert(notifications)
      .values({
        workspaceId,
        recipientUserId: recipient,
        type: 'WORKFLOW_NOTIFICATION',
        title: rule.name,
        message: String(cfg.message || `Workflow alert for ${entity?.title || entity?.quotationNumber || entityType}`).slice(0, 500),
        entityType,
        entityId,
        dedupeKey,
      })
      .returning();
    return { notificationId: notif.id, recipientUserId: recipient };
  }

  if (subtype === 'ADD_CRM_ACTIVITY' && ['LEAD', 'CONTACT'].includes(entityType)) {
    const [act] = await tx
      .insert(crmActivities)
      .values({
        workspaceId,
        entityType,
        entityId,
        actionType: 'WORKFLOW_NOTE',
        actorUserId: rule.createdBy,
        summary: String(cfg.summary || `Workflow "${rule.name}" executed`).slice(0, 500),
        metadata: { ruleId: rule.id, nodeId: node.id },
      })
      .returning();
    return { activityId: act.id };
  }

  return { note: `Action ${subtype} completed` };
}

export const workflowGraphExecutor = {
  async dryRunWorkflow({ workspaceId, definition, entityType = 'LEAD', entityId = null }) {
    const validation = await workflowValidationService.validateWorkflow({ workspaceId, definition });
    const entity = entityId
      ? await loadTargetEntity(workspaceId, entityType, entityId)
      : {
          id: '00000000-0000-0000-0000-000000000000',
          title: 'Sample Opportunity',
          status: 'PROPOSAL',
          priority: 'HIGH',
          estimatedValue: '50000.00',
        };

    if (!validation.valid) {
      return { validation, steps: [] };
    }

    const nodeMap = new Map(definition.nodes.map((n) => [n.id, n]));
    const trigger = definition.nodes.find((n) => n.kind === 'TRIGGER');
    const steps = [];
    const visited = new Set();
    let curId = trigger?.id || null;

    while (curId && !visited.has(curId)) {
      visited.add(curId);
      const node = nodeMap.get(curId);
      if (!node) break;

      if (node.kind === 'TRIGGER') {
        steps.push({ nodeId: node.id, kind: node.kind, label: node.label, outcome: 'TRIGGER_MATCHED' });
        curId = findNextNodeId(definition, node.id, 'next');
      } else if (node.kind === 'CONDITION') {
        const passed = await evaluateConditionNode({
          node,
          workspaceId,
          entityType,
          entityId: entity?.id || entityId,
          entity,
        });
        steps.push({
          nodeId: node.id,
          kind: node.kind,
          label: node.label,
          outcome: passed ? 'BRANCH_YES' : 'BRANCH_NO',
        });
        curId = findNextNodeId(definition, node.id, passed ? 'yes' : 'no');
      } else if (node.kind === 'WAIT') {
        steps.push({
          nodeId: node.id,
          kind: node.kind,
          label: node.label,
          outcome: 'WAIT_SCHEDULED (Dry Run continues immediately)',
        });
        curId = findNextNodeId(definition, node.id, 'next');
      } else if (node.kind === 'ACTION') {
        steps.push({
          nodeId: node.id,
          kind: node.kind,
          subtype: node.subtype,
          label: node.label,
          outcome: `ACTION_PREPARED: ${node.subtype}`,
        });
        curId = findNextNodeId(definition, node.id, 'next');
      } else {
        steps.push({ nodeId: node.id, kind: node.kind, label: node.label, outcome: 'END_REACHED' });
        break;
      }
    }

    return { validation, steps };
  },

  async executeGraph({
    rule,
    triggerType,
    triggerEventId,
    entityType,
    entityId,
    context = {},
    resumeFromNodeId = null,
    existingExecutionId = null,
    priorResults = [],
  }) {
    const definition = rule.workflowDefinition;
    if (!definition?.nodes?.length) {
      throw new BadRequestError('Rule does not contain a visual workflow definition');
    }

    const idempotencyKey = `${rule.id}:v${rule.version || 1}:${triggerEventId}`.slice(0, 220);

    return db.transaction(async (tx) => {
      if (!existingExecutionId) {
        const [dup] = await tx
          .select({ id: automationExecutions.id })
          .from(automationExecutions)
          .where(eq(automationExecutions.idempotencyKey, idempotencyKey))
          .limit(1);
        if (dup) {
          return { ruleId: rule.id, status: 'DUPLICATE_SKIPPED' };
        }
      }

      const entity = await loadTargetEntity(rule.workspaceId, entityType, entityId, tx);
      const nodeMap = new Map(definition.nodes.map((n) => [n.id, n]));
      const triggerNode = definition.nodes.find((n) => n.kind === 'TRIGGER');
      let curId = resumeFromNodeId || triggerNode?.id || null;

      const nodeResults = [...priorResults];
      const visited = new Set(priorResults.map((r) => r.nodeId));
      const createdTaskIds = [];
      const createdNotificationIds = [];

      while (curId && !visited.has(curId)) {
        visited.add(curId);
        const node = nodeMap.get(curId);
        if (!node) break;

        if (node.kind === 'TRIGGER') {
          nodeResults.push({ nodeId: node.id, kind: 'TRIGGER', status: 'MATCHED', at: new Date().toISOString() });
          curId = findNextNodeId(definition, node.id, 'next');
        } else if (node.kind === 'CONDITION') {
          const passed = await evaluateConditionNode({
            node,
            workspaceId: rule.workspaceId,
            entityType,
            entityId,
            entity,
            executor: tx,
          });
          nodeResults.push({
            nodeId: node.id,
            kind: 'CONDITION',
            status: passed ? 'YES' : 'NO',
            at: new Date().toISOString(),
          });
          curId = findNextNodeId(definition, node.id, passed ? 'yes' : 'no');
        } else if (node.kind === 'WAIT') {
          const cfg = node.config || {};
          const delayMs =
            cfg.waitMode === 'UNTIL_RESPONSE'
              ? Number(cfg.maxTimeoutDays || 3) * MS_PER_DAY
              : Number(cfg.days || 0) * MS_PER_DAY + Number(cfg.hours || 0) * MS_PER_HOUR;
          const resumeAt = new Date(Date.now() + Math.max(MS_PER_HOUR, delayMs));
          const nextAfterWait = findNextNodeId(definition, node.id, 'next');

          nodeResults.push({
            nodeId: node.id,
            kind: 'WAIT',
            status: 'WAITING',
            resumeAt: resumeAt.toISOString(),
          });

          if (existingExecutionId) {
            await tx
              .update(automationExecutions)
              .set({
                status: 'WAITING',
                currentNodeId: nextAfterWait,
                resumeAt,
                waitConfig: cfg,
                nodeResults,
              })
              .where(eq(automationExecutions.id, existingExecutionId));
          } else {
            await tx.insert(automationExecutions).values({
              workspaceId: rule.workspaceId,
              ruleId: rule.id,
              triggerEventId,
              entityType,
              entityId,
              idempotencyKey,
              status: 'WAITING',
              workflowVersion: rule.version || 1,
              currentNodeId: nextAfterWait,
              resumeAt,
              waitConfig: cfg,
              nodeResults,
            });
          }
          return { ruleId: rule.id, status: 'WAITING', resumeAt };
        } else if (node.kind === 'ACTION') {
          const actRes = await executeActionNode({
            node,
            rule,
            workspaceId: rule.workspaceId,
            entityType,
            entityId,
            entity,
            context,
            tx,
          });
          if (actRes.createdTaskId) createdTaskIds.push(actRes.createdTaskId);
          if (actRes.notificationId) createdNotificationIds.push(actRes.notificationId);
          nodeResults.push({
            nodeId: node.id,
            kind: 'ACTION',
            subtype: node.subtype,
            status: 'SUCCESS',
            output: actRes,
            at: new Date().toISOString(),
          });
          curId = findNextNodeId(definition, node.id, 'next');
        } else {
          nodeResults.push({ nodeId: node.id, kind: 'END', status: 'COMPLETED', at: new Date().toISOString() });
          break;
        }
      }

      const completedAt = new Date();
      if (existingExecutionId) {
        await tx
          .update(automationExecutions)
          .set({
            status: 'SUCCESS',
            currentNodeId: null,
            resumeAt: null,
            nodeResults,
            result: { createdTaskIds, createdNotificationIds },
            completedAt,
          })
          .where(eq(automationExecutions.id, existingExecutionId));
      } else {
        await tx.insert(automationExecutions).values({
          workspaceId: rule.workspaceId,
          ruleId: rule.id,
          triggerEventId,
          entityType,
          entityId,
          idempotencyKey,
          status: 'SUCCESS',
          workflowVersion: rule.version || 1,
          nodeResults,
          result: { createdTaskIds, createdNotificationIds },
          completedAt,
        });
      }

      return { ruleId: rule.id, status: 'SUCCESS', nodeResults, createdTaskIds, createdNotificationIds };
    });
  },

  async resumeWaitingExecutions(now = new Date()) {
    const due = await db
      .select()
      .from(automationExecutions)
      .where(and(eq(automationExecutions.status, 'WAITING'), lte(automationExecutions.resumeAt, now)))
      .limit(25);

    let resumed = 0;
    for (const exec of due) {
      const [rule] = await db
        .select()
        .from(workspaceAutomationRules)
        .where(eq(workspaceAutomationRules.id, exec.ruleId))
        .limit(1);

      if (!rule || !rule.isActive || rule.workflowStatus !== 'ACTIVE') {
        await db
          .update(automationExecutions)
          .set({ status: 'CANCELLED', completedAt: now, errorDetails: 'Workflow paused or archived before resume' })
          .where(eq(automationExecutions.id, exec.id));
        continue;
      }

      await this.executeGraph({
        rule,
        triggerType: rule.triggerType,
        triggerEventId: exec.triggerEventId,
        entityType: exec.entityType,
        entityId: exec.entityId,
        resumeFromNodeId: exec.currentNodeId,
        existingExecutionId: exec.id,
        priorResults: exec.nodeResults || [],
      });
      resumed += 1;
    }

    return resumed;
  },

  async retryExecution({ workspaceId, executionId }) {
    const [exec] = await db
      .select()
      .from(automationExecutions)
      .where(and(eq(automationExecutions.id, executionId), eq(automationExecutions.workspaceId, workspaceId)))
      .limit(1);

    if (!exec) throw new NotFoundError('Execution record not found');
    if (exec.status !== 'FAILED') {
      throw new BadRequestError('Only FAILED executions can be retried');
    }
    if (exec.retryCount >= exec.maxRetries) {
      throw new BadRequestError('Maximum retry limit reached');
    }

    const [rule] = await db
      .select()
      .from(workspaceAutomationRules)
      .where(eq(workspaceAutomationRules.id, exec.ruleId))
      .limit(1);
    if (!rule) throw new NotFoundError('Workflow rule not found');

    await db
      .update(automationExecutions)
      .set({ retryCount: exec.retryCount + 1 })
      .where(eq(automationExecutions.id, exec.id));

    return this.executeGraph({
      rule,
      triggerType: rule.triggerType,
      triggerEventId: exec.triggerEventId,
      entityType: exec.entityType,
      entityId: exec.entityId,
      resumeFromNodeId: exec.currentNodeId,
      existingExecutionId: exec.id,
      priorResults: exec.nodeResults || [],
    });
  },
};
