import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import {
  contacts,
  crmActivities,
  leads,
  quotationTemplates,
  quotations,
  tasks,
  users,
  workspaceMembers,
} from '../../../database/schema/index.js';
import { DEFAULT_LEAD_STAGES } from '../../crmConfig/constants/industryProfiles.js';
import { MEANINGFUL_ACTIVITY_TYPES } from '../../automation/constants/automationDefaults.js';
import { followUpIntelligenceService } from '../../automation/services/followUpIntelligenceService.js';
import { computeDelta, dateKeyInTz, resolveReportingPeriod } from '../utils/periodUtils.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SUBMITTED_QUOTE_STATUSES = new Set([
  'SENT',
  'VIEWED',
  'NEGOTIATION',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
  'CONVERTED',
]);

function inRange(dateVal, start, end) {
  if (!dateVal) return false;
  const t = new Date(dateVal).getTime();
  return t >= start.getTime() && t <= end.getTime();
}

function groupByTimeBucket(rows, dateField, granularity, timezone) {
  const map = new Map();
  for (const r of rows) {
    const d = r[dateField];
    if (!d) continue;
    const dayKey = dateKeyInTz(d, timezone);
    let bucket = dayKey;
    if (granularity === 'month') {
      bucket = dayKey.slice(0, 7);
    } else if (granularity === 'week') {
      const dt = new Date(`${dayKey}T00:00:00Z`);
      const day = dt.getUTCDay();
      const diff = (day === 0 ? -6 : 1) - day;
      dt.setUTCDate(dt.getUTCDate() + diff);
      bucket = dt.toISOString().slice(0, 10);
    }
    map.set(bucket, (map.get(bucket) || 0) + 1);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([bucket, count]) => ({ bucket, count }));
}

function roundMoney(num) {
  return Number((Number(num || 0)).toFixed(2));
}

export const analyticsService = {
  async getCrmOverview({ workspace, period = 'last_30_days', startDate, endDate }) {
    const range = resolveReportingPeriod({
      period,
      startDate,
      endDate,
      timezone: workspace.timezone,
    });
    const wsId = workspace.id;

    const [
      allContacts,
      allLeads,
      allTasks,
      allQuotes,
      intel,
    ] = await Promise.all([
      db.select().from(contacts).where(and(eq(contacts.workspaceId, wsId), isNull(contacts.deletedAt))),
      db.select().from(leads).where(and(eq(leads.workspaceId, wsId), isNull(leads.deletedAt))),
      db.select().from(tasks).where(and(eq(tasks.workspaceId, wsId), isNull(tasks.deletedAt))),
      db.select().from(quotations).where(and(eq(quotations.workspaceId, wsId), isNull(quotations.deletedAt))),
      followUpIntelligenceService.getWorkspaceIntelligence({ workspace }),
    ]);

    const newContactsCur = allContacts.filter((c) => inRange(c.createdAt, range.start, range.end)).length;
    const newContactsPrev = allContacts.filter((c) =>
      inRange(c.createdAt, range.previousStart, range.previousEnd)
    ).length;

    const newLeadsCur = allLeads.filter((l) => inRange(l.createdAt, range.start, range.end)).length;
    const newLeadsPrev = allLeads.filter((l) =>
      inRange(l.createdAt, range.previousStart, range.previousEnd)
    ).length;

    const wonLeadsCur = allLeads.filter(
      (l) => l.status === 'WON' && inRange(l.updatedAt, range.start, range.end)
    ).length;
    const wonLeadsPrev = allLeads.filter(
      (l) => l.status === 'WON' && inRange(l.updatedAt, range.previousStart, range.previousEnd)
    ).length;

    const completedTasksCur = allTasks.filter(
      (t) => t.status === 'COMPLETED' && inRange(t.completedAt || t.updatedAt, range.start, range.end)
    ).length;
    const completedTasksPrev = allTasks.filter(
      (t) =>
        t.status === 'COMPLETED' &&
        inRange(t.completedAt || t.updatedAt, range.previousStart, range.previousEnd)
    ).length;

    const sentQuotesCur = allQuotes.filter(
      (q) =>
        SUBMITTED_QUOTE_STATUSES.has(q.status) &&
        inRange(q.sentAt || q.createdAt, range.start, range.end)
    );
    const acceptedQuotesCur = allQuotes.filter(
      (q) => q.status === 'ACCEPTED' && inRange(q.acceptedAt || q.updatedAt, range.start, range.end)
    );
    const acceptedQuotesPrev = allQuotes.filter(
      (q) =>
        q.status === 'ACCEPTED' &&
        inRange(q.acceptedAt || q.updatedAt, range.previousStart, range.previousEnd)
    );

    const totalsByCurrency = {};
    for (const q of sentQuotesCur) {
      const cur = (q.currency || 'INR').toUpperCase();
      if (!totalsByCurrency[cur]) {
        totalsByCurrency[cur] = { quotedValue: 0, acceptedValue: 0 };
      }
      totalsByCurrency[cur].quotedValue = roundMoney(
        totalsByCurrency[cur].quotedValue + Number(q.grandTotal || 0)
      );
    }
    for (const q of acceptedQuotesCur) {
      const cur = (q.currency || 'INR').toUpperCase();
      if (!totalsByCurrency[cur]) {
        totalsByCurrency[cur] = { quotedValue: 0, acceptedValue: 0 };
      }
      totalsByCurrency[cur].acceptedValue = roundMoney(
        totalsByCurrency[cur].acceptedValue + Number(q.grandTotal || 0)
      );
    }

    const totalOpenTasks = allTasks.filter((t) =>
      ['TODO', 'IN_PROGRESS', 'WAITING'].includes(t.status)
    ).length;

    return {
      period: {
        key: range.period,
        label: range.label,
        timezone: range.timezone,
        start: range.startIso,
        end: range.endIso,
      },
      customers: {
        total: allContacts.length,
        newInPeriod: computeDelta(newContactsCur, newContactsPrev),
      },
      leads: {
        total: allLeads.length,
        open: allLeads.filter((l) => !['WON', 'LOST'].includes(l.status)).length,
        wonTotal: allLeads.filter((l) => l.status === 'WON').length,
        lostTotal: allLeads.filter((l) => l.status === 'LOST').length,
        staleCount: intel.counts.staleLeads,
        newInPeriod: computeDelta(newLeadsCur, newLeadsPrev),
        wonInPeriod: computeDelta(wonLeadsCur, wonLeadsPrev),
      },
      followUps: {
        dueToday: intel.counts.today,
        overdue: intel.counts.overdue,
        upcoming: intel.counts.upcoming,
        openTasks: totalOpenTasks,
        completedInPeriod: computeDelta(completedTasksCur, completedTasksPrev),
      },
      quotations: {
        createdInPeriod: allQuotes.filter((q) => inRange(q.createdAt, range.start, range.end)).length,
        sentInPeriod: sentQuotesCur.length,
        acceptedInPeriod: computeDelta(acceptedQuotesCur.length, acceptedQuotesPrev.length),
        awaitingResponse: intel.counts.awaitingQuotations,
        totalsByCurrency,
      },
    };
  },

  async getLeadAnalytics({
    workspace,
    period = 'last_30_days',
    startDate,
    endDate,
    granularity = 'day',
  }) {
    const range = resolveReportingPeriod({ period, startDate, endDate, timezone: workspace.timezone });
    const wsId = workspace.id;

    const [{ stages: wsStages, closedStageKeys }, allLeads, stageActivities] = await Promise.all([
      followUpIntelligenceService.getWorkspaceConfigAndStages(wsId),
      db.select().from(leads).where(and(eq(leads.workspaceId, wsId), isNull(leads.deletedAt))),
      db
        .select()
        .from(crmActivities)
        .where(
          and(
            eq(crmActivities.workspaceId, wsId),
            eq(crmActivities.entityType, 'LEAD'),
            eq(crmActivities.actionType, 'STATUS_CHANGED')
          )
        ),
    ]);

    const configuredStages = wsStages.length > 0 ? wsStages : DEFAULT_LEAD_STAGES;
    const periodLeads = allLeads.filter((l) => inRange(l.createdAt, range.start, range.end));
    const prevPeriodLeads = allLeads.filter((l) =>
      inRange(l.createdAt, range.previousStart, range.previousEnd)
    );

    const byStageMap = new Map();
    configuredStages.forEach((s) =>
      byStageMap.set(s.stageKey, {
        stageKey: s.stageKey,
        label: s.label,
        colour: s.colour,
        count: 0,
        estimatedValue: 0,
      })
    );
    for (const l of allLeads) {
      if (!byStageMap.has(l.status)) {
        byStageMap.set(l.status, {
          stageKey: l.status,
          label: l.status,
          colour: '#475569',
          count: 0,
          estimatedValue: 0,
        });
      }
      const entry = byStageMap.get(l.status);
      entry.count += 1;
      entry.estimatedValue = roundMoney(entry.estimatedValue + Number(l.estimatedValue || 0));
    }

    const bySourceMap = new Map();
    const byPriorityMap = new Map();
    for (const l of periodLeads) {
      const src = l.source || 'Unspecified';
      if (!bySourceMap.has(src)) bySourceMap.set(src, { source: src, total: 0, won: 0, lost: 0 });
      const sEntry = bySourceMap.get(src);
      sEntry.total += 1;
      if (l.status === 'WON') sEntry.won += 1;
      if (l.status === 'LOST') sEntry.lost += 1;

      const prio = l.priority || 'MEDIUM';
      byPriorityMap.set(prio, (byPriorityMap.get(prio) || 0) + 1);
    }

    const wonCount = allLeads.filter((l) => l.status === 'WON').length;
    const lostCount = allLeads.filter((l) => l.status === 'LOST').length;
    const closedTotal = wonCount + lostCount;
    const qualifiedOrBeyond = allLeads.filter(
      (l) => !['NEW', 'CONTACTED'].includes(l.status)
    ).length;

    const lostLeads = allLeads.filter((l) => l.status === 'LOST');
    const lostBySource = new Map();
    let lostValue = 0;
    for (const l of lostLeads) {
      const src = l.source || 'Unspecified';
      lostBySource.set(src, (lostBySource.get(src) || 0) + 1);
      lostValue = roundMoney(lostValue + Number(l.estimatedValue || 0));
    }

    return {
      period: { key: range.period, label: range.label, start: range.startIso, end: range.endIso },
      acquisition: {
        newLeads: computeDelta(periodLeads.length, prevPeriodLeads.length),
        trend: groupByTimeBucket(periodLeads, 'createdAt', granularity, range.timezone),
      },
      pipeline: {
        stages: Array.from(byStageMap.values()),
        openCount: allLeads.filter((l) => !closedStageKeys.has(l.status)).length,
        stageTransitionCount: stageActivities.filter((a) =>
          inRange(a.createdAt, range.start, range.end)
        ).length,
      },
      bySource: Array.from(bySourceMap.values()).sort((a, b) => b.total - a.total),
      byPriority: Array.from(byPriorityMap.entries()).map(([priority, count]) => ({
        priority,
        count,
      })),
      conversions: {
        overallWinRate: closedTotal > 0 ? Number(((wonCount / closedTotal) * 100).toFixed(1)) : null,
        overallFormula: 'WON leads / (WON + LOST leads) × 100 (current-stage snapshot)',
        leadToQualifiedRate:
          allLeads.length > 0
            ? Number(((qualifiedOrBeyond / allLeads.length) * 100).toFixed(1))
            : null,
        wonCount,
        lostCount,
        closedTotal,
      },
      lossAnalysis: {
        totalLost: lostCount,
        lostValue,
        bySource: Array.from(lostBySource.entries()).map(([source, count]) => ({ source, count })),
        reasonNote:
          'Structured loss reasons are optional via custom lead fields; configure a loss_reason field to segment by reason.',
      },
    };
  },

  async getCustomerAnalytics({ workspace, period = 'last_30_days', startDate, endDate }) {
    const range = resolveReportingPeriod({ period, startDate, endDate, timezone: workspace.timezone });
    const wsId = workspace.id;

    const [allContacts, activities, intel] = await Promise.all([
      db.select().from(contacts).where(and(eq(contacts.workspaceId, wsId), isNull(contacts.deletedAt))),
      db
        .select()
        .from(crmActivities)
        .where(and(eq(crmActivities.workspaceId, wsId), eq(crmActivities.entityType, 'CONTACT'))),
      followUpIntelligenceService.getWorkspaceIntelligence({ workspace }),
    ]);

    const newCur = allContacts.filter((c) => inRange(c.createdAt, range.start, range.end));
    const newPrev = allContacts.filter((c) =>
      inRange(c.createdAt, range.previousStart, range.previousEnd)
    );

    const meaningfulActivities = activities.filter(
      (a) => MEANINGFUL_ACTIVITY_TYPES.has(a.actionType) && inRange(a.createdAt, range.start, range.end)
    );
    const activeContactIds = new Set(meaningfulActivities.map((a) => a.entityId));

    const byType = new Map();
    for (const c of allContacts) {
      const t = c.contactType || 'PERSON';
      byType.set(t, (byType.get(t) || 0) + 1);
    }

    return {
      period: { key: range.period, label: range.label, start: range.startIso, end: range.endIso },
      totals: {
        totalCustomers: allContacts.length,
        newCustomers: computeDelta(newCur.length, newPrev.length),
        activeInPeriod: activeContactIds.size,
        inactiveInPeriod: Math.max(0, allContacts.length - activeContactIds.size),
        upcomingRenewals: intel.upcomingRenewals.length,
      },
      growthTrend: groupByTimeBucket(newCur, 'createdAt', 'day', range.timezone),
      byContactType: Array.from(byType.entries()).map(([contactType, count]) => ({
        contactType,
        count,
      })),
      engagement: {
        meaningfulInteractionsInPeriod: meaningfulActivities.length,
      },
    };
  },

  async getFollowUpAnalytics({ workspace, period = 'last_30_days', startDate, endDate }) {
    const range = resolveReportingPeriod({ period, startDate, endDate, timezone: workspace.timezone });
    const wsId = workspace.id;
    const now = new Date();

    const [allTasks, openLeads] = await Promise.all([
      db.select().from(tasks).where(and(eq(tasks.workspaceId, wsId), isNull(tasks.deletedAt))),
      db.select().from(leads).where(and(eq(leads.workspaceId, wsId), isNull(leads.deletedAt))),
    ]);

    const periodTasks = allTasks.filter((t) => inRange(t.createdAt, range.start, range.end));
    const completed = periodTasks.filter((t) => t.status === 'COMPLETED');
    const cancelled = periodTasks.filter((t) => t.status === 'CANCELLED');
    const eligibleForCompletion = periodTasks.filter((t) => t.status !== 'CANCELLED');
    const overdue = allTasks.filter(
      (t) =>
        ['TODO', 'IN_PROGRESS', 'WAITING'].includes(t.status) &&
        t.dueAt &&
        new Date(t.dueAt).getTime() < now.getTime()
    );

    let delayHoursSum = 0;
    let delayCount = 0;
    for (const t of completed) {
      if (t.dueAt && t.completedAt) {
        const diffHours =
          (new Date(t.completedAt).getTime() - new Date(t.dueAt).getTime()) / (60 * 60 * 1000);
        delayHoursSum += Math.max(0, diffHours);
        delayCount += 1;
      }
    }

    const byTypeMap = new Map();
    for (const t of periodTasks) {
      const k = t.taskType || 'GENERAL';
      if (!byTypeMap.has(k)) byTypeMap.set(k, { taskType: k, total: 0, completed: 0 });
      const e = byTypeMap.get(k);
      e.total += 1;
      if (t.status === 'COMPLETED') e.completed += 1;
    }

    const leadsWithOpenTask = new Set(
      allTasks
        .filter((t) => t.relatedLeadId && ['TODO', 'IN_PROGRESS', 'WAITING'].includes(t.status))
        .map((t) => t.relatedLeadId)
    );
    const activeOpenLeads = openLeads.filter((l) => !['WON', 'LOST'].includes(l.status));
    const leadsWithoutNextActivity = activeOpenLeads.filter(
      (l) => !leadsWithOpenTask.has(l.id)
    ).length;

    return {
      period: { key: range.period, label: range.label, start: range.startIso, end: range.endIso },
      summary: {
        createdInPeriod: periodTasks.length,
        completedInPeriod: completed.length,
        cancelledInPeriod: cancelled.length,
        currentOverdue: overdue.length,
        completionRate:
          eligibleForCompletion.length > 0
            ? Number(((completed.length / eligibleForCompletion.length) * 100).toFixed(1))
            : null,
        completionFormula: 'COMPLETED tasks / (Created tasks excluding CANCELLED) × 100',
        averageCompletionDelayHours:
          delayCount > 0 ? Number((delayHoursSum / delayCount).toFixed(1)) : null,
        leadsWithoutNextActivity,
      },
      byActivityType: Array.from(byTypeMap.values()),
    };
  },

  async getQuotationAnalytics({ workspace, period = 'last_30_days', startDate, endDate }) {
    const range = resolveReportingPeriod({ period, startDate, endDate, timezone: workspace.timezone });
    const wsId = workspace.id;

    const [allQuotes, templates] = await Promise.all([
      db.select().from(quotations).where(and(eq(quotations.workspaceId, wsId), isNull(quotations.deletedAt))),
      db.select().from(quotationTemplates).where(eq(quotationTemplates.workspaceId, wsId)),
    ]);

    const tplNameMap = new Map(templates.map((t) => [t.id, t.name]));
    const periodQuotes = allQuotes.filter((q) => inRange(q.createdAt, range.start, range.end));
    const submittedInPeriod = allQuotes.filter(
      (q) =>
        SUBMITTED_QUOTE_STATUSES.has(q.status) &&
        inRange(q.sentAt || q.createdAt, range.start, range.end)
    );

    const statusCounts = {};
    for (const q of periodQuotes) {
      statusCounts[q.status] = (statusCounts[q.status] || 0) + 1;
    }

    const totalsByCurrency = {};
    const ensureCur = (cur) => {
      const c = (cur || 'INR').toUpperCase();
      if (!totalsByCurrency[c]) {
        totalsByCurrency[c] = {
          currency: c,
          quotedCount: 0,
          totalQuotedValue: 0,
          acceptedValue: 0,
          rejectedValue: 0,
          pendingValue: 0,
        };
      }
      return totalsByCurrency[c];
    };

    let responseHoursSum = 0;
    let responseCount = 0;
    const byTemplateMap = new Map();

    for (const q of submittedInPeriod) {
      const bucket = ensureCur(q.currency);
      const val = Number(q.grandTotal || 0);
      bucket.quotedCount += 1;
      bucket.totalQuotedValue = roundMoney(bucket.totalQuotedValue + val);
      if (q.status === 'ACCEPTED' || q.status === 'CONVERTED') {
        bucket.acceptedValue = roundMoney(bucket.acceptedValue + val);
      } else if (q.status === 'REJECTED') {
        bucket.rejectedValue = roundMoney(bucket.rejectedValue + val);
      } else if (['SENT', 'VIEWED', 'NEGOTIATION'].includes(q.status)) {
        bucket.pendingValue = roundMoney(bucket.pendingValue + val);
      }

      const respondedAt = q.acceptedAt || q.rejectedAt || q.viewedAt;
      if (q.sentAt && respondedAt) {
        const hrs = (new Date(respondedAt).getTime() - new Date(q.sentAt).getTime()) / (60 * 60 * 1000);
        if (hrs >= 0) {
          responseHoursSum += hrs;
          responseCount += 1;
        }
      }

      const tplName = q.templateId ? tplNameMap.get(q.templateId) || 'Custom Template' : 'Default';
      if (!byTemplateMap.has(tplName)) {
        byTemplateMap.set(tplName, { templateName: tplName, sent: 0, accepted: 0, rejected: 0 });
      }
      const te = byTemplateMap.get(tplName);
      te.sent += 1;
      if (q.status === 'ACCEPTED' || q.status === 'CONVERTED') te.accepted += 1;
      if (q.status === 'REJECTED') te.rejected += 1;
    }

    const decidedCount =
      submittedInPeriod.filter((q) => ['ACCEPTED', 'CONVERTED', 'REJECTED'].includes(q.status)).length;
    const acceptedCount = submittedInPeriod.filter((q) =>
      ['ACCEPTED', 'CONVERTED'].includes(q.status)
    ).length;
    const rejectedCount = submittedInPeriod.filter((q) => q.status === 'REJECTED').length;

    return {
      period: { key: range.period, label: range.label, start: range.startIso, end: range.endIso },
      counts: {
        totalCreatedInPeriod: periodQuotes.length,
        submittedInPeriod: submittedInPeriod.length,
        draftsExcludedFromSent: periodQuotes.filter((q) => q.status === 'DRAFT').length,
        byStatus: statusCounts,
      },
      rates: {
        acceptanceRate:
          decidedCount > 0 ? Number(((acceptedCount / decidedCount) * 100).toFixed(1)) : null,
        rejectionRate:
          decidedCount > 0 ? Number(((rejectedCount / decidedCount) * 100).toFixed(1)) : null,
        averageResponseHours:
          responseCount > 0 ? Number((responseHoursSum / responseCount).toFixed(1)) : null,
        rateFormula: 'Accepted (or Rejected) / Decided submitted quotations × 100',
      },
      totalsByCurrency: Object.values(totalsByCurrency),
      byTemplate: Array.from(byTemplateMap.values()),
    };
  },

  async getEmployeePerformance({
    workspace,
    period = 'last_30_days',
    startDate,
    endDate,
    actorUser,
    actorRole,
    filterEmployeeId = null,
  }) {
    const range = resolveReportingPeriod({ period, startDate, endDate, timezone: workspace.timezone });
    const wsId = workspace.id;
    const isRestrictedToSelf = actorRole === 'MEMBER';

    const [membersRows, allLeads, allTasks, allQuotes] = await Promise.all([
      db
        .select({ userId: workspaceMembers.userId, role: workspaceMembers.role, name: users.name, email: users.email })
        .from(workspaceMembers)
        .innerJoin(users, eq(workspaceMembers.userId, users.id))
        .where(and(eq(workspaceMembers.workspaceId, wsId), eq(workspaceMembers.status, 'ACTIVE'))),
      db.select().from(leads).where(and(eq(leads.workspaceId, wsId), isNull(leads.deletedAt))),
      db.select().from(tasks).where(and(eq(tasks.workspaceId, wsId), isNull(tasks.deletedAt))),
      db.select().from(quotations).where(and(eq(quotations.workspaceId, wsId), isNull(quotations.deletedAt))),
    ]);

    let targetMembers = membersRows;
    if (isRestrictedToSelf) {
      targetMembers = membersRows.filter((m) => m.userId === actorUser.id);
    } else if (filterEmployeeId) {
      targetMembers = membersRows.filter((m) => m.userId === filterEmployeeId);
    }

    const now = new Date();
    const employees = targetMembers.map((m) => {
      const uid = m.userId;
      const assignedLeads = allLeads.filter((l) => l.assignedTo === uid);
      const userTasks = allTasks.filter((t) => t.assignedTo === uid);
      const userQuotes = allQuotes.filter(
        (q) => (q.assignedTo === uid || q.createdBy === uid) && SUBMITTED_QUOTE_STATUSES.has(q.status)
      );

      const completedInPeriod = userTasks.filter(
        (t) => t.status === 'COMPLETED' && inRange(t.completedAt || t.updatedAt, range.start, range.end)
      ).length;
      const overdue = userTasks.filter(
        (t) =>
          ['TODO', 'IN_PROGRESS', 'WAITING'].includes(t.status) &&
          t.dueAt &&
          new Date(t.dueAt).getTime() < now.getTime()
      ).length;

      return {
        userId: uid,
        name: m.name,
        role: m.role,
        leadsAssigned: assignedLeads.length,
        leadsWon: assignedLeads.filter(
          (l) => l.status === 'WON' && inRange(l.updatedAt, range.start, range.end)
        ).length,
        leadsLost: assignedLeads.filter(
          (l) => l.status === 'LOST' && inRange(l.updatedAt, range.start, range.end)
        ).length,
        followUpsCompleted: completedInPeriod,
        followUpsOverdue: overdue,
        openTasks: userTasks.filter((t) => ['TODO', 'IN_PROGRESS', 'WAITING'].includes(t.status))
          .length,
        quotationsHandled: userQuotes.length,
      };
    });

    return {
      period: { key: range.period, label: range.label, start: range.startIso, end: range.endIso },
      scope: isRestrictedToSelf ? 'SELF_ONLY' : 'WORKSPACE',
      employees,
    };
  },

  async getIndustryAnalytics({ workspace }) {
    const wsId = workspace.id;
    const { profile, customFields } =
      await followUpIntelligenceService.getWorkspaceConfigAndStages(wsId);

    const [allContacts, allLeads, allQuotes] = await Promise.all([
      db.select().from(contacts).where(and(eq(contacts.workspaceId, wsId), isNull(contacts.deletedAt))),
      db.select().from(leads).where(and(eq(leads.workspaceId, wsId), isNull(leads.deletedAt))),
      db.select().from(quotations).where(and(eq(quotations.workspaceId, wsId), isNull(quotations.deletedAt))),
    ]);

    const entityRows = {
      CONTACT: allContacts,
      LEAD: allLeads,
      QUOTATION: allQuotes,
    };

    const fieldBreakdowns = customFields
      .filter((f) => ['SELECT', 'MULTI_SELECT', 'RADIO', 'BOOLEAN'].includes(f.fieldType))
      .map((field) => {
        const rows = entityRows[field.entityType] || [];
        const counts = new Map();
        for (const r of rows) {
          const val = r.customFields?.[field.fieldKey];
          if (val === undefined || val === null || val === '') continue;
          const vals = Array.isArray(val) ? val : [String(val)];
          for (const v of vals) {
            counts.set(v, (counts.get(v) || 0) + 1);
          }
        }
        return {
          entityType: field.entityType,
          fieldKey: field.fieldKey,
          label: field.label,
          distribution: Array.from(counts.entries())
            .sort(([, a], [, b]) => b - a)
            .map(([value, count]) => ({ value, count })),
        };
      })
      .filter((b) => b.distribution.length > 0);

    return {
      industryKey: profile?.industryKey || 'OTHER',
      businessType: profile?.businessType || null,
      fieldBreakdowns,
    };
  },
};
