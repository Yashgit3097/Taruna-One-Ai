import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import {
  contacts,
  crmActivities,
  leads,
  quotations,
  tasks,
  users,
  workspaceCrmFields,
  workspaceCrmProfiles,
  workspaceLeadStages,
} from '../../../database/schema/index.js';
import {
  MEANINGFUL_ACTIVITY_TYPES,
  mergeAutomationConfig,
} from '../constants/automationDefaults.js';
import { leadScoringService } from './leadScoringService.js';
import { relationshipHealthService } from './relationshipHealthService.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function getTodayDateString(timezone = 'Asia/Kolkata', now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    return `${y}-${m}-${d}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

function getDateKeyInTz(dateVal, timezone = 'Asia/Kolkata') {
  if (!dateVal) return null;
  return getTodayDateString(timezone, new Date(dateVal));
}

export const followUpIntelligenceService = {
  async getWorkspaceConfigAndStages(workspaceId) {
    const [[profile], stages, customFields] = await Promise.all([
      db
        .select()
        .from(workspaceCrmProfiles)
        .where(eq(workspaceCrmProfiles.workspaceId, workspaceId))
        .limit(1),
      db
        .select()
        .from(workspaceLeadStages)
        .where(eq(workspaceLeadStages.workspaceId, workspaceId)),
      db
        .select()
        .from(workspaceCrmFields)
        .where(
          and(
            eq(workspaceCrmFields.workspaceId, workspaceId),
            eq(workspaceCrmFields.isActive, true)
          )
        ),
    ]);

    const automationConfig = mergeAutomationConfig(profile?.automationConfig || {});
    const closedStageKeys = new Set(['WON', 'LOST']);
    stages.forEach((s) => {
      if (s.isClosed || s.outcome === 'WON' || s.outcome === 'LOST') {
        closedStageKeys.add(s.stageKey);
      }
    });

    return { profile, automationConfig, stages, closedStageKeys, customFields };
  },

  async getLastMeaningfulMap(workspaceId, entityType, entityIds) {
    if (!entityIds || entityIds.length === 0) return new Map();
    const rows = await db
      .select({
        entityId: crmActivities.entityId,
        actionType: crmActivities.actionType,
        createdAt: crmActivities.createdAt,
      })
      .from(crmActivities)
      .where(
        and(
          eq(crmActivities.workspaceId, workspaceId),
          eq(crmActivities.entityType, entityType),
          inArray(crmActivities.entityId, entityIds)
        )
      )
      .orderBy(desc(crmActivities.createdAt));

    const map = new Map();
    for (const row of rows) {
      if (!MEANINGFUL_ACTIVITY_TYPES.has(row.actionType)) continue;
      if (!map.has(row.entityId)) {
        map.set(row.entityId, row.createdAt);
      }
    }
    return map;
  },

  async getWorkspaceIntelligence({ workspace, now = new Date() }) {
    const workspaceId = workspace.id;
    const timezone = workspace.timezone || 'Asia/Kolkata';
    const todayStr = getTodayDateString(timezone, now);
    const upcomingCutoff = new Date(now.getTime() + 7 * MS_PER_DAY);

    const { profile, automationConfig, closedStageKeys, customFields } =
      await this.getWorkspaceConfigAndStages(workspaceId);

    const [openTasksRows, activeLeadsRows, awaitingQuotesRows] = await Promise.all([
      db
        .select({
          task: tasks,
          contactName: sql`CONCAT(${contacts.firstName}, ' ', COALESCE(${contacts.lastName}, ''))`,
          contactCompany: contacts.companyName,
          leadTitle: leads.title,
          assigneeName: users.name,
        })
        .from(tasks)
        .leftJoin(contacts, eq(tasks.relatedContactId, contacts.id))
        .leftJoin(leads, eq(tasks.relatedLeadId, leads.id))
        .leftJoin(users, eq(tasks.assignedTo, users.id))
        .where(
          and(
            eq(tasks.workspaceId, workspaceId),
            isNull(tasks.deletedAt),
            inArray(tasks.status, ['TODO', 'IN_PROGRESS', 'WAITING'])
          )
        )
        .orderBy(tasks.dueAt),
      db
        .select({
          lead: leads,
          contactName: sql`CONCAT(${contacts.firstName}, ' ', COALESCE(${contacts.lastName}, ''))`,
          assigneeName: users.name,
        })
        .from(leads)
        .leftJoin(contacts, eq(leads.contactId, contacts.id))
        .leftJoin(users, eq(leads.assignedTo, users.id))
        .where(and(eq(leads.workspaceId, workspaceId), isNull(leads.deletedAt)))
        .limit(200),
      db
        .select()
        .from(quotations)
        .where(
          and(
            eq(quotations.workspaceId, workspaceId),
            isNull(quotations.deletedAt),
            inArray(quotations.status, ['SENT', 'VIEWED', 'NEGOTIATION'])
          )
        )
        .orderBy(quotations.validUntil)
        .limit(100),
    ]);

    const todayFollowUps = [];
    const overdueFollowUps = [];
    const upcomingFollowUps = [];

    const taskStatsByLead = new Map();
    for (const row of openTasksRows) {
      const t = row.task;
      const item = {
        id: t.id,
        title: t.title,
        taskType: t.taskType,
        priority: t.priority,
        status: t.status,
        dueAt: t.dueAt,
        assignedTo: t.assignedTo,
        assigneeName: row.assigneeName || 'Unassigned',
        relatedContactId: t.relatedContactId,
        contactName: row.contactName ? String(row.contactName).trim() : row.contactCompany || null,
        relatedLeadId: t.relatedLeadId,
        leadTitle: row.leadTitle || null,
      };

      const isOverdue = t.dueAt && new Date(t.dueAt).getTime() < now.getTime();
      const dueDateKey = getDateKeyInTz(t.dueAt, timezone);

      if (t.relatedLeadId) {
        const cur = taskStatsByLead.get(t.relatedLeadId) || { overdue: 0, pending: 0 };
        if (isOverdue) cur.overdue += 1;
        else cur.pending += 1;
        taskStatsByLead.set(t.relatedLeadId, cur);
      }

      if (isOverdue) {
        const daysOverdue = Math.max(
          1,
          Math.floor((now.getTime() - new Date(t.dueAt).getTime()) / MS_PER_DAY)
        );
        overdueFollowUps.push({
          ...item,
          daysOverdue,
          suggestedNextAction:
            t.taskType === 'CALL'
              ? 'Complete overdue call or reschedule immediately'
              : 'Follow up and update task outcome',
        });
      } else if (dueDateKey === todayStr) {
        todayFollowUps.push(item);
      } else if (t.dueAt && new Date(t.dueAt) <= upcomingCutoff) {
        upcomingFollowUps.push(item);
      }
    }

    const openLeads = activeLeadsRows.filter((r) => !closedStageKeys.has(r.lead.status));
    const leadIds = openLeads.map((r) => r.lead.id);
    const lastMeaningfulMap = await this.getLastMeaningfulMap(workspaceId, 'LEAD', leadIds);

    const quoteCountByLead = new Map();
    const awaitingQuotations = [];
    for (const q of awaitingQuotesRows) {
      if (q.leadId) {
        quoteCountByLead.set(q.leadId, (quoteCountByLead.get(q.leadId) || 0) + 1);
      }
      const refTime = q.sentAt ? new Date(q.sentAt).getTime() : new Date(q.createdAt).getTime();
      const daysWaiting = Math.max(0, Math.floor((now.getTime() - refTime) / MS_PER_DAY));
      awaitingQuotations.push({
        id: q.id,
        quotationNumber: q.quotationNumber,
        title: q.title,
        status: q.status,
        customerName: q.customerNameSnapshot,
        grandTotal: q.grandTotal,
        currency: q.currency,
        validUntil: q.validUntil,
        sentAt: q.sentAt,
        daysWaiting,
        needsFollowUp: daysWaiting >= automationConfig.quotationNoResponseDays,
      });
    }

    const staleLeads = [];
    const prioritizedLeads = [];

    for (const row of openLeads) {
      const lead = row.lead;
      const lastMeaningfulAt = lastMeaningfulMap.get(lead.id) || null;
      const stats = taskStatsByLead.get(lead.id) || { overdue: 0, pending: 0 };
      const awaitingQuotes = quoteCountByLead.get(lead.id) || 0;

      const scoring = leadScoringService.scoreLead({
        lead,
        lastMeaningfulAt,
        overdueTasks: stats.overdue,
        pendingTasks: stats.pending,
        awaitingQuotations: awaitingQuotes,
        config: automationConfig,
        now,
      });

      const leadSummary = {
        id: lead.id,
        title: lead.title,
        status: lead.status,
        priority: lead.priority,
        estimatedValue: lead.estimatedValue,
        currency: lead.currency,
        assignedTo: lead.assignedTo,
        assigneeName: row.assigneeName || 'Unassigned',
        contactId: lead.contactId,
        contactName: row.contactName ? String(row.contactName).trim() : lead.companyName || null,
        ...scoring,
      };

      prioritizedLeads.push(leadSummary);

      const leadAgeDays = Math.floor(
        (now.getTime() - new Date(lead.createdAt).getTime()) / MS_PER_DAY
      );
      if (
        scoring.daysSinceInteraction >= automationConfig.staleLeadDays &&
        leadAgeDays >= automationConfig.newLeadGraceDays
      ) {
        staleLeads.push(leadSummary);
      }
    }

    prioritizedLeads.sort((a, b) => b.score - a.score);
    staleLeads.sort((a, b) => b.daysSinceInteraction - a.daysSinceInteraction);

    // Upcoming customer renewals (only when renewalDateFieldKey is configured on workspace)
    const upcomingRenewals = [];
    const renewalFieldKey = automationConfig.renewalDateFieldKey;
    const configuredRenewalField = renewalFieldKey
      ? customFields.find(
          (f) => f.entityType === 'CONTACT' && f.fieldKey === renewalFieldKey && f.fieldType === 'DATE'
        )
      : null;

    if (configuredRenewalField) {
      const contactRows = await db
        .select()
        .from(contacts)
        .where(and(eq(contacts.workspaceId, workspaceId), isNull(contacts.deletedAt)))
        .limit(200);
      for (const c of contactRows) {
        const rawDate = c.customFields?.[renewalFieldKey];
        if (!rawDate) continue;
        const parsed = new Date(rawDate);
        if (Number.isNaN(parsed.getTime())) continue;
        const daysUntil = Math.ceil((parsed.getTime() - now.getTime()) / MS_PER_DAY);
        if (daysUntil >= -7 && daysUntil <= automationConfig.renewalLookaheadDays) {
          upcomingRenewals.push({
            contactId: c.id,
            contactName: `${c.firstName} ${c.lastName || ''}`.trim(),
            companyName: c.companyName,
            fieldLabel: configuredRenewalField.label,
            renewalDate: rawDate,
            daysUntil,
          });
        }
      }
    }

    const recommendedActions = [];
    prioritizedLeads.slice(0, 5).forEach((l) => {
      if (l.category === 'HIGH' || l.reasons.length > 0) {
        recommendedActions.push({
          entityType: 'LEAD',
          entityId: l.id,
          title: l.title,
          action: l.reasons[0] || 'Schedule next follow-up',
          priorityCategory: l.category,
          score: l.score,
        });
      }
    });

    return {
      industryKey: profile?.industryKey || 'OTHER',
      automationConfig,
      counts: {
        today: todayFollowUps.length,
        overdue: overdueFollowUps.length,
        upcoming: upcomingFollowUps.length,
        staleLeads: staleLeads.length,
        awaitingQuotations: awaitingQuotations.length,
        upcomingRenewals: upcomingRenewals.length,
      },
      todayFollowUps: todayFollowUps.slice(0, 20),
      overdueFollowUps: overdueFollowUps.slice(0, 20),
      upcomingFollowUps: upcomingFollowUps.slice(0, 20),
      staleLeads: staleLeads.slice(0, 20),
      awaitingQuotations: awaitingQuotations.slice(0, 20),
      prioritizedLeads: prioritizedLeads.slice(0, 15),
      upcomingRenewals,
      recommendedActions,
    };
  },

  async getLeadPriority({ workspaceId, lead, now = new Date() }) {
    const { automationConfig } = await this.getWorkspaceConfigAndStages(workspaceId);
    const [lastMap, openTasksRows, quoteRows] = await Promise.all([
      this.getLastMeaningfulMap(workspaceId, 'LEAD', [lead.id]),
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

    let overdueTasks = 0;
    let pendingTasks = 0;
    openTasksRows.forEach((t) => {
      if (t.dueAt && new Date(t.dueAt).getTime() < now.getTime()) overdueTasks += 1;
      else pendingTasks += 1;
    });

    return leadScoringService.scoreLead({
      lead,
      lastMeaningfulAt: lastMap.get(lead.id) || null,
      overdueTasks,
      pendingTasks,
      awaitingQuotations: quoteRows.length,
      config: automationConfig,
      now,
    });
  },

  async getContactHealth({ workspaceId, contact, now = new Date() }) {
    const { automationConfig } = await this.getWorkspaceConfigAndStages(workspaceId);
    const [lastMap, openTasksRows, quoteRows] = await Promise.all([
      this.getLastMeaningfulMap(workspaceId, 'CONTACT', [contact.id]),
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

    const overdueTasks = openTasksRows.filter(
      (t) => t.dueAt && new Date(t.dueAt).getTime() < now.getTime()
    ).length;

    let upcomingRenewalDays = null;
    if (automationConfig.renewalDateFieldKey) {
      const rawDate = contact.customFields?.[automationConfig.renewalDateFieldKey];
      if (rawDate) {
        const parsed = new Date(rawDate);
        if (!Number.isNaN(parsed.getTime())) {
          upcomingRenewalDays = Math.ceil((parsed.getTime() - now.getTime()) / MS_PER_DAY);
        }
      }
    }

    return relationshipHealthService.evaluateContact({
      contact,
      lastMeaningfulAt: lastMap.get(contact.id) || null,
      overdueTasks,
      unansweredQuotations: quoteRows.length,
      upcomingRenewalDays,
      config: automationConfig,
      now,
    });
  },

  async getFollowUpInbox({
    workspace,
    tab = 'today',
    search = '',
    priority = '',
    assignedTo = '',
    page = 1,
    limit = 20,
  }) {
    const intel = await this.getWorkspaceIntelligence({ workspace });
    let items = [];

    if (tab === 'today') items = intel.todayFollowUps;
    else if (tab === 'overdue') items = intel.overdueFollowUps;
    else if (tab === 'upcoming') items = intel.upcomingFollowUps;
    else if (tab === 'stale') items = intel.staleLeads;
    else if (tab === 'awaiting') items = intel.awaitingQuotations;
    else if (tab === 'completed') {
      const rows = await db
        .select({
          task: tasks,
          assigneeName: users.name,
        })
        .from(tasks)
        .leftJoin(users, eq(tasks.assignedTo, users.id))
        .where(
          and(
            eq(tasks.workspaceId, workspace.id),
            isNull(tasks.deletedAt),
            eq(tasks.status, 'COMPLETED')
          )
        )
        .orderBy(desc(tasks.completedAt))
        .limit(50);
      items = rows.map((r) => ({
        id: r.task.id,
        title: r.task.title,
        taskType: r.task.taskType,
        priority: r.task.priority,
        status: r.task.status,
        dueAt: r.task.dueAt,
        completedAt: r.task.completedAt,
        assignedTo: r.task.assignedTo,
        assigneeName: r.assigneeName || 'Unassigned',
        relatedContactId: r.task.relatedContactId,
        relatedLeadId: r.task.relatedLeadId,
      }));
    }

    const q = String(search || '').trim().toLowerCase();
    if (q) {
      items = items.filter(
        (it) =>
          (it.title || '').toLowerCase().includes(q) ||
          (it.contactName || '').toLowerCase().includes(q) ||
          (it.customerName || '').toLowerCase().includes(q) ||
          (it.leadTitle || '').toLowerCase().includes(q) ||
          (it.quotationNumber || '').toLowerCase().includes(q)
      );
    }
    if (priority) {
      items = items.filter((it) => it.priority === priority || it.category === priority);
    }
    if (assignedTo) {
      items = items.filter((it) => it.assignedTo === assignedTo);
    }

    const total = items.length;
    const p = Math.max(1, Number(page) || 1);
    const l = Math.min(100, Math.max(1, Number(limit) || 20));
    const paged = items.slice((p - 1) * l, p * l);

    return {
      tab,
      counts: intel.counts,
      items: paged,
      pagination: {
        page: p,
        limit: l,
        total,
        totalPages: Math.max(1, Math.ceil(total / l)),
      },
    };
  },
};
