import { and, eq, inArray, isNull } from 'drizzle-orm';
import { logger } from '../../../common/logger/logger.js';
import { db } from '../../../database/db.js';
import {
  automationExecutions,
  notifications,
  tasks,
  workspaceAutomationRules,
  workspaceMembers,
  workspaces,
} from '../../../database/schema/index.js';
import { followUpIntelligenceService } from './followUpIntelligenceService.js';
import { workflowGraphExecutor } from './workflowGraphExecutor.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

async function resolveSafeAssignee(workspaceId, candidateUserId, fallbackUserId, tx) {
  const tryId = candidateUserId || fallbackUserId;
  if (!tryId) return fallbackUserId;
  const [member] = await tx
    .select({ userId: workspaceMembers.userId })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, tryId),
        eq(workspaceMembers.status, 'ACTIVE')
      )
    )
    .limit(1);
  return member ? member.userId : fallbackUserId;
}

export const automationEngineService = {
  async dispatchTrigger({
    workspaceId,
    triggerType,
    triggerEventId,
    entityType,
    entityId,
    context = {},
  }) {
    const rules = await db
      .select()
      .from(workspaceAutomationRules)
      .where(
        and(
          eq(workspaceAutomationRules.workspaceId, workspaceId),
          eq(workspaceAutomationRules.triggerType, triggerType),
          eq(workspaceAutomationRules.isActive, true)
        )
      );

    if (rules.length === 0) return [];

    const results = [];
    for (const rule of rules) {
      if (rule.workflowStatus === 'ARCHIVED' || rule.workflowStatus === 'DRAFT' || rule.workflowStatus === 'PAUSED') {
        continue;
      }
      if (rule.workflowDefinition?.nodes?.length > 0) {
        try {
          const graphOutcome = await workflowGraphExecutor.executeGraph({
            rule,
            triggerType,
            triggerEventId,
            entityType,
            entityId,
            context,
          });
          results.push(graphOutcome);
        } catch (err) {
          logger.error('Visual workflow execution failed', {
            ruleId: rule.id,
            workspaceId,
            triggerType,
            message: err.message,
          });
          results.push({ ruleId: rule.id, status: 'FAILED', error: err.message });
        }
        continue;
      }

      const idempotencyKey = `${rule.id}:${triggerEventId}`.slice(0, 220);

      try {
        const outcome = await db.transaction(async (tx) => {
          const [existingExec] = await tx
            .select({ id: automationExecutions.id })
            .from(automationExecutions)
            .where(eq(automationExecutions.idempotencyKey, idempotencyKey))
            .limit(1);

          if (existingExec) {
            return { ruleId: rule.id, status: 'DUPLICATE_SKIPPED' };
          }

          const conditions = rule.conditions || {};
          const cfg = rule.configuration || {};

          if (
            Array.isArray(conditions.targetStages) &&
            conditions.targetStages.length > 0 &&
            context.stage &&
            !conditions.targetStages.includes(context.stage)
          ) {
            await tx.insert(automationExecutions).values({
              workspaceId,
              ruleId: rule.id,
              triggerEventId,
              entityType,
              entityId,
              idempotencyKey,
              status: 'SKIPPED',
              result: { reason: `Stage ${context.stage} not in targetStages` },
            });
            return { ruleId: rule.id, status: 'SKIPPED' };
          }

          if (conditions.requireNoOpenTask && entityType === 'LEAD') {
            const [openTask] = await tx
              .select({ id: tasks.id })
              .from(tasks)
              .where(
                and(
                  eq(tasks.workspaceId, workspaceId),
                  eq(tasks.relatedLeadId, entityId),
                  isNull(tasks.deletedAt),
                  inArray(tasks.status, ['TODO', 'IN_PROGRESS', 'WAITING'])
                )
              )
              .limit(1);
            if (openTask) {
              await tx.insert(automationExecutions).values({
                workspaceId,
                ruleId: rule.id,
                triggerEventId,
                entityType,
                entityId,
                idempotencyKey,
                status: 'SKIPPED',
                result: { reason: 'Open follow-up task already exists', existingTaskId: openTask.id },
              });
              return { ruleId: rule.id, status: 'SKIPPED' };
            }
          }

          const createdTaskIds = [];
          const createdNotificationIds = [];
          const actions = Array.isArray(rule.actions) ? rule.actions : [];

          for (const action of actions) {
            const type = action?.type;

            if (type === 'CREATE_FOLLOW_UP_TASK') {
              const dueInDays = Math.max(0, Math.min(90, Number(action.dueInDays ?? cfg.dueInDays ?? 1)));
              const dueAt = new Date(Date.now() + dueInDays * MS_PER_DAY);
              const assignee = await resolveSafeAssignee(
                workspaceId,
                context.ownerUserId || context.assignedTo,
                rule.createdBy,
                tx
              );

              const [taskRow] = await tx
                .insert(tasks)
                .values({
                  workspaceId,
                  title: String(
                    context.suggestedTitle ||
                      `${rule.name}: ${context.entityTitle || 'Follow-up'}`
                  ).slice(0, 200),
                  description: `Automatically scheduled by rule "${rule.name}".`,
                  taskType: action.taskType || cfg.taskType || 'FOLLOW_UP',
                  priority: action.priority || cfg.priority || 'MEDIUM',
                  status: 'TODO',
                  assignedTo: assignee,
                  createdBy: rule.createdBy,
                  relatedLeadId: entityType === 'LEAD' ? entityId : context.leadId || null,
                  relatedContactId: entityType === 'CONTACT' ? entityId : context.contactId || null,
                  dueAt,
                })
                .returning();
              createdTaskIds.push(taskRow.id);
            } else if (
              type === 'CREATE_INTERNAL_NOTIFICATION' ||
              type === 'NOTIFY_ASSIGNED_EMPLOYEE' ||
              type === 'ESCALATE_OVERDUE_FOLLOW_UP'
            ) {
              const recipient = await resolveSafeAssignee(
                workspaceId,
                context.assignedTo || context.ownerUserId,
                rule.createdBy,
                tx
              );
              const dedupeKey = `auto:${rule.id}:${triggerEventId}:${recipient}`.slice(0, 180);
              const inserted = await tx
                .insert(notifications)
                .values({
                  workspaceId,
                  recipientUserId: recipient,
                  type: 'AUTOMATION_ALERT',
                  title: `${rule.name}`,
                  message:
                    context.notificationMessage ||
                    `Attention needed on ${context.entityTitle || entityType}.`,
                  entityType,
                  entityId,
                  dedupeKey,
                })
                .onConflictDoNothing({ target: notifications.dedupeKey })
                .returning();
              if (inserted[0]) createdNotificationIds.push(inserted[0].id);
            }
          }

          await tx.insert(automationExecutions).values({
            workspaceId,
            ruleId: rule.id,
            triggerEventId,
            entityType,
            entityId,
            idempotencyKey,
            status: 'SUCCESS',
            result: { createdTaskIds, createdNotificationIds },
          });

          return {
            ruleId: rule.id,
            status: 'SUCCESS',
            createdTaskIds,
            createdNotificationIds,
          };
        });

        results.push(outcome);
      } catch (err) {
        logger.error('Automation rule execution failed', {
          ruleId: rule.id,
          workspaceId,
          triggerType,
          message: err.message,
        });
        await db
          .insert(automationExecutions)
          .values({
            workspaceId,
            ruleId: rule.id,
            triggerEventId,
            entityType,
            entityId,
            idempotencyKey: `${idempotencyKey}:err:${Date.now()}`.slice(0, 220),
            status: 'FAILED',
            errorDetails: err.message,
          })
          .catch(() => {});
        results.push({ ruleId: rule.id, status: 'FAILED', error: err.message });
      }
    }

    return results;
  },

  async runScheduledAutomations(now = new Date()) {
    await workflowGraphExecutor.resumeWaitingExecutions(now).catch((err) => {
      logger.error('Failed resuming waiting workflow executions', { message: err.message });
    });

    const scheduledTypes = [
      'LEAD_INACTIVE',
      'TASK_OVERDUE',
      'QUOTATION_NO_RESPONSE',
      'CUSTOMER_RENEWAL_APPROACHING',
    ];

    const activeRules = await db
      .select({ workspaceId: workspaceAutomationRules.workspaceId })
      .from(workspaceAutomationRules)
      .where(
        and(
          eq(workspaceAutomationRules.isActive, true),
          inArray(workspaceAutomationRules.triggerType, scheduledTypes)
        )
      );

    const workspaceIds = Array.from(new Set(activeRules.map((r) => r.workspaceId)));
    if (workspaceIds.length === 0) return { processedWorkspaces: 0, executions: 0 };

    const dateBucket = now.toISOString().slice(0, 10);
    let totalExecutions = 0;

    for (const wsId of workspaceIds) {
      const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, wsId)).limit(1);
      if (!ws) continue;

      const intel = await followUpIntelligenceService.getWorkspaceIntelligence({ workspace: ws, now });

      for (const lead of intel.staleLeads) {
        const res = await this.dispatchTrigger({
          workspaceId: ws.id,
          triggerType: 'LEAD_INACTIVE',
          triggerEventId: `stale:${lead.id}:${dateBucket}`,
          entityType: 'LEAD',
          entityId: lead.id,
          context: {
            entityTitle: lead.title,
            assignedTo: lead.assignedTo,
            contactId: lead.contactId,
            notificationMessage: `Lead "${lead.title}" has had no meaningful contact for ${lead.daysSinceInteraction} days.`,
          },
        });
        totalExecutions += res.length;
      }

      for (const task of intel.overdueFollowUps) {
        const res = await this.dispatchTrigger({
          workspaceId: ws.id,
          triggerType: 'TASK_OVERDUE',
          triggerEventId: `overdue:${task.id}:${dateBucket}`,
          entityType: 'TASK',
          entityId: task.id,
          context: {
            entityTitle: task.title,
            assignedTo: task.assignedTo,
            leadId: task.relatedLeadId,
            contactId: task.relatedContactId,
            notificationMessage: `Task "${task.title}" is overdue by ${task.daysOverdue} day(s).`,
          },
        });
        totalExecutions += res.length;
      }

      for (const q of intel.awaitingQuotations.filter((item) => item.needsFollowUp)) {
        const res = await this.dispatchTrigger({
          workspaceId: ws.id,
          triggerType: 'QUOTATION_NO_RESPONSE',
          triggerEventId: `q_no_resp:${q.id}:${dateBucket}`,
          entityType: 'QUOTATION',
          entityId: q.id,
          context: {
            entityTitle: `${q.quotationNumber} (${q.customerName || 'Customer'})`,
            notificationMessage: `Quotation ${q.quotationNumber} has awaited customer response for ${q.daysWaiting} days.`,
          },
        });
        totalExecutions += res.length;
      }

      for (const r of intel.upcomingRenewals) {
        const res = await this.dispatchTrigger({
          workspaceId: ws.id,
          triggerType: 'CUSTOMER_RENEWAL_APPROACHING',
          triggerEventId: `renewal:${r.contactId}:${r.renewalDate}`,
          entityType: 'CONTACT',
          entityId: r.contactId,
          context: {
            entityTitle: r.contactName,
            suggestedTitle: `Renewal follow-up: ${r.contactName} (${r.fieldLabel})`,
            notificationMessage: `${r.contactName} has an upcoming renewal on ${r.renewalDate}.`,
          },
        });
        totalExecutions += res.length;
      }
    }

    return { processedWorkspaces: workspaceIds.length, executions: totalExecutions };
  },
};

export function startAutomationScheduler(intervalMs = 60_000) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await automationEngineService.runScheduledAutomations();
    } catch (err) {
      logger.error('Automation scheduler tick failed', { message: err.message });
    } finally {
      running = false;
    }
  };

  const timer = setInterval(tick, intervalMs);
  if (typeof timer.unref === 'function') timer.unref();
  return () => clearInterval(timer);
}
