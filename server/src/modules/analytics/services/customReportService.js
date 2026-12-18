import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import {
  automationExecutions,
  contacts,
  crmActivities,
  leads,
  quotations,
  tasks,
  workspaceCrmFields,
  workspaceSavedReports,
} from '../../../database/schema/index.js';
import { BadRequestError, NotFoundError } from '../../../common/errors/AppError.js';
import { dateKeyInTz, resolveReportingPeriod } from '../utils/periodUtils.js';

export const REPORT_ALLOWLIST = Object.freeze({
  CONTACTS: {
    groupBy: ['contactType', 'date'],
    numericFields: [],
    filterFields: ['contactType'],
    entityType: 'CONTACT',
  },
  LEADS: {
    groupBy: ['status', 'priority', 'source', 'date'],
    numericFields: ['estimatedValue'],
    filterFields: ['status', 'priority', 'source'],
    entityType: 'LEAD',
  },
  TASKS: {
    groupBy: ['status', 'priority', 'taskType', 'date'],
    numericFields: [],
    filterFields: ['status', 'priority', 'taskType'],
    entityType: null,
  },
  CRM_ACTIVITIES: {
    groupBy: ['entityType', 'actionType', 'date'],
    numericFields: [],
    filterFields: ['entityType', 'actionType'],
    entityType: null,
  },
  QUOTATIONS: {
    groupBy: ['status', 'currency', 'date'],
    numericFields: ['grandTotal', 'subtotal', 'taxAmount'],
    filterFields: ['status', 'currency'],
    entityType: 'QUOTATION',
  },
  AUTOMATION_EXECUTIONS: {
    groupBy: ['status', 'entityType', 'date'],
    numericFields: [],
    filterFields: ['status', 'entityType'],
    entityType: null,
  },
});

export const customReportService = {
  async runReport({ workspace, config }) {
    const wsId = workspace.id;
    const {
      dataSource,
      aggregation = 'COUNT',
      metricField = null,
      groupBy = 'status',
      period = 'last_30_days',
      startDate = null,
      endDate = null,
      filters = {},
    } = config;

    const spec = REPORT_ALLOWLIST[dataSource];
    if (!spec) {
      throw new BadRequestError(`Unsupported dataSource: ${dataSource}`);
    }

    if (aggregation !== 'COUNT') {
      if (!metricField || !spec.numericFields.includes(metricField)) {
        throw new BadRequestError(
          `Aggregation ${aggregation} is not supported for field "${metricField || ''}" on ${dataSource}`
        );
      }
    }

    const isCustomGroup = String(groupBy).startsWith('custom:');
    let customFieldKey = null;
    if (isCustomGroup) {
      customFieldKey = String(groupBy).slice('custom:'.length);
      if (!spec.entityType) {
        throw new BadRequestError(`Custom field grouping is not supported on ${dataSource}`);
      }
      const [cf] = await db
        .select()
        .from(workspaceCrmFields)
        .where(
          and(
            eq(workspaceCrmFields.workspaceId, wsId),
            eq(workspaceCrmFields.entityType, spec.entityType),
            eq(workspaceCrmFields.fieldKey, customFieldKey),
            eq(workspaceCrmFields.isActive, true)
          )
        )
        .limit(1);
      if (!cf) {
        throw new BadRequestError(`Invalid or inactive custom field "${customFieldKey}"`);
      }
    } else if (!spec.groupBy.includes(groupBy)) {
      throw new BadRequestError(`Invalid groupBy "${groupBy}" for ${dataSource}`);
    }

    for (const fk of Object.keys(filters || {})) {
      if (!spec.filterFields.includes(fk)) {
        throw new BadRequestError(`Filter "${fk}" is not allowed on ${dataSource}`);
      }
    }

    const range = resolveReportingPeriod({
      period,
      startDate,
      endDate,
      timezone: workspace.timezone,
    });

    let rows = [];
    if (dataSource === 'CONTACTS') {
      rows = await db.select().from(contacts).where(and(eq(contacts.workspaceId, wsId), isNull(contacts.deletedAt)));
    } else if (dataSource === 'LEADS') {
      rows = await db.select().from(leads).where(and(eq(leads.workspaceId, wsId), isNull(leads.deletedAt)));
    } else if (dataSource === 'TASKS') {
      rows = await db.select().from(tasks).where(and(eq(tasks.workspaceId, wsId), isNull(tasks.deletedAt)));
    } else if (dataSource === 'CRM_ACTIVITIES') {
      rows = await db.select().from(crmActivities).where(eq(crmActivities.workspaceId, wsId));
    } else if (dataSource === 'QUOTATIONS') {
      rows = await db.select().from(quotations).where(and(eq(quotations.workspaceId, wsId), isNull(quotations.deletedAt)));
    } else if (dataSource === 'AUTOMATION_EXECUTIONS') {
      rows = await db.select().from(automationExecutions).where(eq(automationExecutions.workspaceId, wsId));
    }

    const filtered = rows.filter((r) => {
      const dt = r.createdAt || r.executedAt;
      if (dt) {
        const t = new Date(dt).getTime();
        if (t < range.start.getTime() || t > range.end.getTime()) return false;
      }
      for (const [k, v] of Object.entries(filters || {})) {
        if (v !== undefined && v !== null && v !== '' && String(r[k]) !== String(v)) {
          return false;
        }
      }
      return true;
    });

    const groups = new Map();
    for (const r of filtered) {
      let key;
      if (groupBy === 'date') {
        key = dateKeyInTz(r.createdAt || r.executedAt, range.timezone) || 'Unknown';
      } else if (isCustomGroup) {
        const rawVal = r.customFields?.[customFieldKey];
        key = rawVal !== undefined && rawVal !== null && rawVal !== '' ? String(rawVal) : 'Unassigned';
      } else {
        key = r[groupBy] ? String(r[groupBy]) : 'Unspecified';
      }

      if (!groups.has(key)) groups.set(key, { key, count: 0, sum: 0 });
      const entry = groups.get(key);
      entry.count += 1;
      if (metricField) {
        entry.sum += Number(r[metricField] || 0);
      }
    }

    const series = Array.from(groups.values()).map((g) => {
      let value = g.count;
      if (aggregation === 'SUM') value = Number(g.sum.toFixed(2));
      else if (aggregation === 'AVG') value = g.count > 0 ? Number((g.sum / g.count).toFixed(2)) : 0;
      return { label: g.key, value, count: g.count };
    });

    series.sort((a, b) =>
      groupBy === 'date' ? a.label.localeCompare(b.label) : b.value - a.value
    );

    return {
      dataSource,
      aggregation,
      metricField,
      groupBy,
      period: range.label,
      totalRecords: filtered.length,
      series,
    };
  },

  async listSavedReports(workspaceId) {
    return db
      .select()
      .from(workspaceSavedReports)
      .where(and(eq(workspaceSavedReports.workspaceId, workspaceId), eq(workspaceSavedReports.isArchived, false)))
      .orderBy(desc(workspaceSavedReports.updatedAt));
  },

  async getSavedReport(workspaceId, reportId) {
    const [report] = await db
      .select()
      .from(workspaceSavedReports)
      .where(and(eq(workspaceSavedReports.id, reportId), eq(workspaceSavedReports.workspaceId, workspaceId)))
      .limit(1);
    if (!report) throw new NotFoundError('Saved report not found');
    return report;
  },

  async createSavedReport({ workspaceId, actorUser, payload }) {
    const [created] = await db
      .insert(workspaceSavedReports)
      .values({
        workspaceId,
        name: payload.name.trim(),
        description: payload.description ? payload.description.trim() : null,
        dataSource: payload.dataSource,
        chartType: payload.chartType || 'BAR',
        config: payload.config,
        createdBy: actorUser.id,
        updatedBy: actorUser.id,
      })
      .returning();
    return created;
  },

  async updateSavedReport({ workspaceId, reportId, actorUser, payload }) {
    await this.getSavedReport(workspaceId, reportId);
    const patch = { updatedBy: actorUser.id, updatedAt: new Date() };
    if (payload.name !== undefined) patch.name = payload.name.trim();
    if (payload.description !== undefined) patch.description = payload.description;
    if (payload.chartType !== undefined) patch.chartType = payload.chartType;
    if (payload.config !== undefined) patch.config = payload.config;
    if (payload.isArchived !== undefined) patch.isArchived = payload.isArchived;

    const [updated] = await db
      .update(workspaceSavedReports)
      .set(patch)
      .where(and(eq(workspaceSavedReports.id, reportId), eq(workspaceSavedReports.workspaceId, workspaceId)))
      .returning();
    return updated;
  },

  async deleteSavedReport({ workspaceId, reportId }) {
    await this.getSavedReport(workspaceId, reportId);
    await db
      .delete(workspaceSavedReports)
      .where(and(eq(workspaceSavedReports.id, reportId), eq(workspaceSavedReports.workspaceId, workspaceId)));
  },
};
