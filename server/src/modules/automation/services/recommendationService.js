import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import {
  contacts,
  crmActivities,
  followUpRecommendations,
  leads,
  quotations,
  tasks,
} from '../../../database/schema/index.js';
import { BadRequestError, NotFoundError } from '../../../common/errors/AppError.js';
import { followUpIntelligenceService } from './followUpIntelligenceService.js';

function addDays(date, days) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function buildIndustryLeadRecommendations({ industryKey, lead, priorityInfo, awaitingQuotes, openTasks, now }) {
  const recs = [];
  const stage = lead.status;

  if (awaitingQuotes.length > 0) {
    const q = awaitingQuotes[0];
    recs.push({
      recommendationKey: `quote_followup_${q.id}`,
      suggestedAction: `Follow up on quotation ${q.quotationNumber}`,
      reason: `Quotation ${q.quotationNumber} (${q.status}) is awaiting customer response.`,
      activityType: 'FOLLOW_UP',
      suggestedDueAt: addDays(now, 1).toISOString(),
      priority: 'HIGH',
    });
  }

  if (priorityInfo.daysSinceInteraction >= 5) {
    const byIndustry = {
      IT_SERVICES: {
        action: 'Schedule technical discussion or product demo',
        activityType: 'MEETING',
      },
      MANUFACTURING: {
        action: 'Confirm technical specifications & commercial requirements',
        activityType: 'CALL',
      },
      CONSULTANCY: {
        action: 'Schedule discovery or engagement scope review call',
        activityType: 'CALL',
      },
      REAL_ESTATE: {
        action: 'Follow up on property preferences or site visit',
        activityType: 'CALL',
      },
    };
    const picked = byIndustry[industryKey] || {
      action: `Follow up with ${lead.title}`,
      activityType: 'FOLLOW_UP',
    };
    recs.push({
      recommendationKey: `reengage_${stage}_${Math.floor(priorityInfo.daysSinceInteraction / 7)}`,
      suggestedAction: picked.action,
      reason: `No meaningful customer interaction for ${priorityInfo.daysSinceInteraction} days.`,
      activityType: picked.activityType,
      suggestedDueAt: addDays(now, 1).toISOString(),
      priority: priorityInfo.category === 'HIGH' ? 'HIGH' : 'MEDIUM',
    });
  }

  if (openTasks.length === 0) {
    recs.push({
      recommendationKey: `next_step_${stage}`,
      suggestedAction:
        stage === 'NEW'
          ? `Initial qualification call for ${lead.title}`
          : `Schedule next ${stage.toLowerCase()} step`,
      reason: 'No open follow-up task is currently scheduled for this lead.',
      activityType: 'CALL',
      suggestedDueAt: addDays(now, 2).toISOString(),
      priority: lead.priority || 'MEDIUM',
    });
  }

  return recs;
}

function buildContactRecommendations({ contact, healthInfo, awaitingQuotes, openTasks, now }) {
  const recs = [];
  const fullName = `${contact.firstName} ${contact.lastName || ''}`.trim();

  if (awaitingQuotes.length > 0) {
    recs.push({
      recommendationKey: `contact_quote_${awaitingQuotes[0].id}`,
      suggestedAction: `Follow up with ${fullName} on ${awaitingQuotes[0].quotationNumber}`,
      reason: 'Customer has an open sent quotation awaiting response.',
      activityType: 'FOLLOW_UP',
      suggestedDueAt: addDays(now, 1).toISOString(),
      priority: 'HIGH',
    });
  }

  if (healthInfo.status !== 'HEALTHY' && openTasks.length === 0) {
    recs.push({
      recommendationKey: `contact_checkin_${healthInfo.status}`,
      suggestedAction: `Check in with ${fullName}`,
      reason: healthInfo.reasons[0] || 'Relationship health needs attention.',
      activityType: 'CALL',
      suggestedDueAt: addDays(now, 2).toISOString(),
      priority: healthInfo.status === 'AT_RISK' ? 'HIGH' : 'MEDIUM',
    });
  }

  return recs;
}

export const recommendationService = {
  async getEntityRecommendations({ workspace, entityType, entityId, now = new Date() }) {
    const workspaceId = workspace.id;
    const { profile } = await followUpIntelligenceService.getWorkspaceConfigAndStages(workspaceId);
    const industryKey = profile?.industryKey || 'OTHER';

    let candidates = [];
    if (entityType === 'LEAD') {
      const [lead] = await db
        .select()
        .from(leads)
        .where(and(eq(leads.id, entityId), eq(leads.workspaceId, workspaceId), isNull(leads.deletedAt)))
        .limit(1);
      if (!lead) throw new NotFoundError('Lead not found');

      const [priorityInfo, openTasks, awaitingQuotes] = await Promise.all([
        followUpIntelligenceService.getLeadPriority({ workspaceId, lead, now }),
        db
          .select()
          .from(tasks)
          .where(
            and(
              eq(tasks.workspaceId, workspaceId),
              eq(tasks.relatedLeadId, lead.id),
              isNull(tasks.deletedAt),
              inArray(tasks.status, ['TODO', 'IN_PROGRESS', 'WAITING'])
            )
          ),
        db
          .select()
          .from(quotations)
          .where(
            and(
              eq(quotations.workspaceId, workspaceId),
              eq(quotations.leadId, lead.id),
              isNull(quotations.deletedAt),
              inArray(quotations.status, ['SENT', 'VIEWED', 'NEGOTIATION'])
            )
          ),
      ]);

      candidates = buildIndustryLeadRecommendations({
        industryKey,
        lead,
        priorityInfo,
        awaitingQuotes,
        openTasks,
        now,
      });
    } else if (entityType === 'CONTACT') {
      const [contact] = await db
        .select()
        .from(contacts)
        .where(and(eq(contacts.id, entityId), eq(contacts.workspaceId, workspaceId), isNull(contacts.deletedAt)))
        .limit(1);
      if (!contact) throw new NotFoundError('Contact not found');

      const [healthInfo, openTasks, awaitingQuotes] = await Promise.all([
        followUpIntelligenceService.getContactHealth({ workspaceId, contact, now }),
        db
          .select()
          .from(tasks)
          .where(
            and(
              eq(tasks.workspaceId, workspaceId),
              eq(tasks.relatedContactId, contact.id),
              isNull(tasks.deletedAt),
              inArray(tasks.status, ['TODO', 'IN_PROGRESS', 'WAITING'])
            )
          ),
        db
          .select()
          .from(quotations)
          .where(
            and(
              eq(quotations.workspaceId, workspaceId),
              eq(quotations.contactId, contact.id),
              isNull(quotations.deletedAt),
              inArray(quotations.status, ['SENT', 'VIEWED', 'NEGOTIATION'])
            )
          ),
      ]);

      candidates = buildContactRecommendations({
        contact,
        healthInfo,
        awaitingQuotes,
        openTasks,
        now,
      });
    } else {
      throw new BadRequestError('Unsupported entityType');
    }

    const persisted = await db
      .select()
      .from(followUpRecommendations)
      .where(
        and(
          eq(followUpRecommendations.workspaceId, workspaceId),
          eq(followUpRecommendations.entityType, entityType),
          eq(followUpRecommendations.entityId, entityId)
        )
      );
    const stateMap = new Map(persisted.map((r) => [r.recommendationKey, r]));

    return candidates
      .filter((c) => {
        const st = stateMap.get(c.recommendationKey);
        return !st || st.status === 'ACTIVE';
      })
      .map((c) => ({
        ...c,
        entityType,
        entityId,
        status: 'ACTIVE',
      }));
  },

  async dismissRecommendation({
    workspaceId,
    entityType,
    entityId,
    recommendationKey,
    actorUser,
  }) {
    const now = new Date();
    const [row] = await db
      .insert(followUpRecommendations)
      .values({
        workspaceId,
        entityType,
        entityId,
        recommendationKey,
        suggestedAction: 'Dismissed recommendation',
        reason: 'Dismissed by user',
        status: 'DISMISSED',
        actedBy: actorUser.id,
        actedAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          followUpRecommendations.workspaceId,
          followUpRecommendations.entityType,
          followUpRecommendations.entityId,
          followUpRecommendations.recommendationKey,
        ],
        set: {
          status: 'DISMISSED',
          actedBy: actorUser.id,
          actedAt: now,
          updatedAt: now,
        },
      })
      .returning();

    return row;
  },

  async convertRecommendationToTask({
    workspace,
    entityType,
    entityId,
    recommendationKey,
    title,
    reason,
    taskType = 'FOLLOW_UP',
    priority = 'MEDIUM',
    dueAt,
    actorUser,
  }) {
    const workspaceId = workspace.id;
    const now = new Date();

    return db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(followUpRecommendations)
        .where(
          and(
            eq(followUpRecommendations.workspaceId, workspaceId),
            eq(followUpRecommendations.entityType, entityType),
            eq(followUpRecommendations.entityId, entityId),
            eq(followUpRecommendations.recommendationKey, recommendationKey)
          )
        )
        .limit(1);

      if (existing?.status === 'CONVERTED' && existing.taskId) {
        throw new BadRequestError(
          'A task has already been created for this recommendation',
          undefined,
          'DUPLICATE_RECOMMENDATION_TASK'
        );
      }

      const [createdTask] = await tx
        .insert(tasks)
        .values({
          workspaceId,
          title: String(title || 'Follow-up').trim().slice(0, 200),
          description: reason ? String(reason).slice(0, 2000) : null,
          taskType: ['GENERAL', 'CALL', 'EMAIL', 'MEETING', 'FOLLOW_UP', 'OTHER'].includes(taskType)
            ? taskType
            : 'FOLLOW_UP',
          priority: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(priority) ? priority : 'MEDIUM',
          status: 'TODO',
          assignedTo: actorUser.id,
          createdBy: actorUser.id,
          relatedContactId: entityType === 'CONTACT' ? entityId : null,
          relatedLeadId: entityType === 'LEAD' ? entityId : null,
          dueAt: dueAt ? new Date(dueAt) : addDays(now, 1),
        })
        .returning();

      await tx
        .insert(followUpRecommendations)
        .values({
          workspaceId,
          entityType,
          entityId,
          recommendationKey,
          suggestedAction: createdTask.title,
          reason: reason || 'Converted to task',
          activityType: createdTask.taskType,
          status: 'CONVERTED',
          taskId: createdTask.id,
          actedBy: actorUser.id,
          actedAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [
            followUpRecommendations.workspaceId,
            followUpRecommendations.entityType,
            followUpRecommendations.entityId,
            followUpRecommendations.recommendationKey,
          ],
          set: {
            status: 'CONVERTED',
            taskId: createdTask.id,
            actedBy: actorUser.id,
            actedAt: now,
            updatedAt: now,
          },
        });

      await tx.insert(crmActivities).values({
        workspaceId,
        entityType,
        entityId,
        actionType: 'TASK_CREATED',
        actorUserId: actorUser.id,
        summary: `Created recommended follow-up task: ${createdTask.title}`,
        metadata: { taskId: createdTask.id, recommendationKey },
      });

      return createdTask;
    });
  },
};
