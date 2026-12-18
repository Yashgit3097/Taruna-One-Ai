import { and, eq } from 'drizzle-orm';
import { db } from '../../src/database/db.js';
import {
  automationExecutions,
  workspaceAutomationRules,
  workspaceSavedReports,
} from '../../src/database/schema/index.js';
import { BUILT_IN_WORKFLOW_TEMPLATES } from '../../src/modules/automation/constants/workflowSchema.js';
import { workflowValidationService } from '../../src/modules/automation/services/workflowValidationService.js';
import { daysAgo } from './seedHelpers.js';

export async function seedAutomationAndAnalyticsForWorkspace({
  wsSpec,
  workspace,
  userMap,
  seededLeads,
  stats,
}) {
  const workflowSpecs = BUILT_IN_WORKFLOW_TEMPLATES.map((tpl, idx) => ({
    templateKey: tpl.templateKey,
    name: `[Demo] ${tpl.name}`,
    description: tpl.description,
    triggerType: tpl.triggerType,
    workflowStatus: idx % 2 === 0 ? 'DRAFT' : 'PAUSED',
    workflowDefinition: tpl.workflowDefinition,
  }));

  const seededRules = [];
  for (const wf of workflowSpecs) {
    // Validate with official workflowValidationService
    const validation = await workflowValidationService.validateWorkflow({
      workspaceId: workspace.id,
      definition: wf.workflowDefinition,
    });
    if (!validation.valid) {
      throw new Error(`Invalid demo workflow "${wf.name}": ${validation.errors.join('; ')}`);
    }

    const [existing] = await db
      .select()
      .from(workspaceAutomationRules)
      .where(
        and(
          eq(workspaceAutomationRules.workspaceId, workspace.id),
          eq(workspaceAutomationRules.name, wf.name)
        )
      )
      .limit(1);

    if (existing) {
      seededRules.push(existing);
      stats.record(wsSpec.slug, wsSpec.name, 'workflows', 'reused');
      continue;
    }

    const [created] = await db
      .insert(workspaceAutomationRules)
      .values({
        workspaceId: workspace.id,
        templateKey: wf.templateKey,
        name: wf.name,
        description: wf.description,
        triggerType: wf.triggerType,
        conditions: {},
        actions: [],
        configuration: { demoSafeMode: true },
        workflowStatus: wf.workflowStatus,
        version: 1,
        workflowDefinition: wf.workflowDefinition,
        // Safe mode: never auto-activate demo workflows
        isActive: false,
        createdBy: userMap.owner.id,
        updatedBy: userMap.owner.id,
      })
      .returning();

    seededRules.push(created);
    stats.record(wsSpec.slug, wsSpec.name, 'workflows', 'created');
  }

  // Seed historical automation executions (idempotent via idempotencyKey)
  const execStatuses = ['SUCCESS', 'SUCCESS', 'SKIPPED', 'FAILED'];
  for (let i = 0; i < Math.min(4, seededRules.length); i += 1) {
    const rule = seededRules[i];
    const lead = seededLeads[i % seededLeads.length];
    const idempotencyKey = `demo_exec_${workspace.id}_${rule.id}_${i}`;

    const [existingExec] = await db
      .select()
      .from(automationExecutions)
      .where(eq(automationExecutions.idempotencyKey, idempotencyKey))
      .limit(1);

    if (existingExec) {
      stats.record(wsSpec.slug, wsSpec.name, 'executions', 'reused');
      continue;
    }

    const executedAt = daysAgo(4 + i * 6, 11, 0);
    await db.insert(automationExecutions).values({
      workspaceId: workspace.id,
      ruleId: rule.id,
      triggerEventId: `demo_evt_${i}`,
      entityType: 'LEAD',
      entityId: lead.id,
      idempotencyKey,
      status: execStatuses[i],
      workflowVersion: 1,
      nodeResults: [{ nodeId: 'n_trig', status: execStatuses[i] }],
      result: { demoSeed: true, simulated: true },
      errorDetails: execStatuses[i] === 'FAILED' ? 'Simulated demo retryable error' : null,
      executedAt,
      completedAt: executedAt,
    });
    stats.record(wsSpec.slug, wsSpec.name, 'executions', 'created');
  }

  // Seed 4 Saved Analytics Reports
  const reportSpecs = [
    {
      name: 'Lead Source Performance',
      description: 'Leads grouped by acquisition channel over the last 90 days.',
      dataSource: 'LEADS',
      chartType: 'BAR',
      config: { dataSource: 'LEADS', aggregation: 'COUNT', groupBy: 'source', period: 'last_90_days', filters: {} },
    },
    {
      name: 'Lead Conversion Pipeline',
      description: 'Distribution of leads across configured CRM stages.',
      dataSource: 'LEADS',
      chartType: 'PIE',
      config: { dataSource: 'LEADS', aggregation: 'COUNT', groupBy: 'status', period: 'last_90_days', filters: {} },
    },
    {
      name: 'Follow-up Completion Status',
      description: 'Completed, overdue, and open tasks across team members.',
      dataSource: 'TASKS',
      chartType: 'BAR',
      config: { dataSource: 'TASKS', aggregation: 'COUNT', groupBy: 'status', period: 'last_30_days', filters: {} },
    },
    {
      name: 'Quotation Lifecycle Value',
      description: 'Total quotation value grouped by lifecycle status.',
      dataSource: 'QUOTATIONS',
      chartType: 'BAR',
      config: { dataSource: 'QUOTATIONS', aggregation: 'SUM', metricField: 'grandTotal', groupBy: 'status', period: 'last_90_days', filters: {} },
    },
  ];

  for (const r of reportSpecs) {
    const [existingReport] = await db
      .select()
      .from(workspaceSavedReports)
      .where(
        and(
          eq(workspaceSavedReports.workspaceId, workspace.id),
          eq(workspaceSavedReports.name, r.name)
        )
      )
      .limit(1);

    if (existingReport) {
      stats.record(wsSpec.slug, wsSpec.name, 'reports', 'reused');
      continue;
    }

    await db.insert(workspaceSavedReports).values({
      workspaceId: workspace.id,
      name: r.name,
      description: r.description,
      dataSource: r.dataSource,
      chartType: r.chartType,
      config: r.config,
      createdBy: userMap.owner.id,
      updatedBy: userMap.owner.id,
    });
    stats.record(wsSpec.slug, wsSpec.name, 'reports', 'created');
  }
}
