import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { generateRandomToken, hashToken } from '../src/common/auth/crypto.js';
import { db, pool } from '../src/database/db.js';
import {
  quotations,
  tasks,
  users,
  workspaceInvitations,
  workspaces,
} from '../src/database/schema/index.js';
import { readOnlyToolDefinitions } from '../src/modules/ai/tools/readOnlyTools.js';
import { computeDelta, resolveReportingPeriod } from '../src/modules/analytics/utils/periodUtils.js';

const runId = `p58_${Date.now().toString(36)}`;
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

describe('Phase 5.8: Advanced CRM Analytics, Custom Reports & AI Insights', () => {
  let ownerAgent;
  let memberAgent;
  let outsiderAgent;
  let ownerUser;
  let workspace;
  let outsiderWorkspaceId;
  let savedReportId;

  before(async () => {
    ownerAgent = request.agent(app);
    memberAgent = request.agent(app);
    outsiderAgent = request.agent(app);

    const ownerReg = await ownerAgent.post('/api/auth/register').send({
      name: 'P58 Owner',
      email: makeEmail('owner'),
      password: 'Password123!',
    });
    assert.equal(ownerReg.status, 201);
    ownerUser = ownerReg.body.data.user;

    const wsRes = await ownerAgent.post('/api/workspaces').send({
      name: `P58 Analytics WS ${runId}`,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
    assert.equal(wsRes.status, 201);
    workspace = wsRes.body.data.workspace;

    // Invite MEMBER
    const memberEmail = makeEmail('member');
    await ownerAgent
      .post(`/api/workspaces/${workspace.id}/invitations`)
      .send({ email: memberEmail, role: 'MEMBER' });
    const [inv] = await db
      .select()
      .from(workspaceInvitations)
      .where(eq(workspaceInvitations.workspaceId, workspace.id));
    const rawToken = generateRandomToken(32);
    await db
      .update(workspaceInvitations)
      .set({ tokenHash: hashToken(rawToken) })
      .where(eq(workspaceInvitations.id, inv.id));

    await memberAgent.post('/api/auth/register').send({
      name: 'P58 Member',
      email: memberEmail,
      password: 'Password123!',
    });
    await memberAgent.post('/api/invitations/accept').send({ token: rawToken });

    // Outsider workspace
    await outsiderAgent.post('/api/auth/register').send({
      name: 'P58 Outsider',
      email: makeEmail('outsider'),
      password: 'Password123!',
    });
    const outWs = await outsiderAgent.post('/api/workspaces').send({
      name: `P58 Outsider WS ${runId}`,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
    outsiderWorkspaceId = outWs.body.data.workspace.id;

    // Seed leads, tasks (including CANCELLED), and multi-currency quotations (DRAFT vs SENT/ACCEPTED)
    await ownerAgent
      .post('/api/leads')
      .set('x-workspace-id', workspace.id)
      .send({ title: 'Won Deal', source: 'Website', priority: 'HIGH', estimatedValue: 50000, status: 'WON' });
    await ownerAgent
      .post('/api/leads')
      .set('x-workspace-id', workspace.id)
      .send({ title: 'Lost Deal', source: 'Referral', priority: 'LOW', estimatedValue: 20000, status: 'LOST' });

    await db.insert(tasks).values([
      {
        workspaceId: workspace.id,
        title: 'Completed Call',
        taskType: 'CALL',
        status: 'COMPLETED',
        completedAt: new Date(),
        assignedTo: ownerUser.id,
        createdBy: ownerUser.id,
      },
      {
        workspaceId: workspace.id,
        title: 'Cancelled Task',
        taskType: 'FOLLOW_UP',
        status: 'CANCELLED',
        assignedTo: ownerUser.id,
        createdBy: ownerUser.id,
      },
    ]);

    await db.insert(quotations).values([
      {
        workspaceId: workspace.id,
        quotationNumber: `QUO-${runId}-1`,
        title: 'Unsent Draft',
        status: 'DRAFT',
        currency: 'INR',
        issueDate: new Date(),
        validUntil: new Date(Date.now() + 86400000),
        grandTotal: '99999.00',
        createdBy: ownerUser.id,
      },
      {
        workspaceId: workspace.id,
        quotationNumber: `QUO-${runId}-2`,
        title: 'Accepted INR Quote',
        status: 'ACCEPTED',
        currency: 'INR',
        issueDate: new Date(),
        validUntil: new Date(Date.now() + 86400000),
        sentAt: new Date(),
        acceptedAt: new Date(),
        grandTotal: '40000.00',
        createdBy: ownerUser.id,
      },
      {
        workspaceId: workspace.id,
        quotationNumber: `QUO-${runId}-3`,
        title: 'Sent USD Quote',
        status: 'SENT',
        currency: 'USD',
        issueDate: new Date(),
        validUntil: new Date(Date.now() + 86400000),
        sentAt: new Date(),
        grandTotal: '1500.00',
        createdBy: ownerUser.id,
      },
    ]);
  });

  after(async () => {
    try {
      const wsIds = [workspace?.id, outsiderWorkspaceId].filter(Boolean);
      if (wsIds.length > 0) {
        await db.delete(workspaces).where(inArray(workspaces.id, wsIds));
      }
      if (createdEmails.length > 0) {
        await db.delete(users).where(inArray(users.email, createdEmails));
      }
    } finally {
      await pool.end();
    }
  });

  it('computes reporting periods and zero-baseline deltas safely', () => {
    const r = resolveReportingPeriod({ period: 'last_7_days', timezone: 'Asia/Kolkata' });
    assert.ok(r.start < r.end);
    assert.ok(r.previousStart < r.previousEnd);

    const zeroPrev = computeDelta(5, 0);
    assert.equal(zeroPrev.comparisonAvailable, false);
    assert.equal(zeroPrev.percentChange, null);

    const validDelta = computeDelta(15, 10);
    assert.equal(validDelta.comparisonAvailable, true);
    assert.equal(validDelta.percentChange, 50);
  });

  it('returns accurate CRM overview, lead conversion, and follow-up analytics (excluding cancelled)', async () => {
    const [ovRes, leadRes, fuRes] = await Promise.all([
      ownerAgent.get('/api/analytics/crm-overview?period=last_30_days').set('x-workspace-id', workspace.id),
      ownerAgent.get('/api/analytics/leads?period=last_30_days').set('x-workspace-id', workspace.id),
      ownerAgent.get('/api/analytics/follow-ups?period=last_30_days').set('x-workspace-id', workspace.id),
    ]);

    assert.equal(ovRes.status, 200);
    assert.equal(ovRes.body.data.leads.wonTotal, 1);
    assert.equal(ovRes.body.data.leads.lostTotal, 1);

    assert.equal(leadRes.status, 200);
    assert.equal(leadRes.body.data.conversions.overallWinRate, 50);
    assert.equal(leadRes.body.data.lossAnalysis.lostValue, 20000);

    assert.equal(fuRes.status, 200);
    assert.equal(fuRes.body.data.summary.completedInPeriod, 1);
    assert.equal(fuRes.body.data.summary.cancelledInPeriod, 1);
    assert.equal(fuRes.body.data.summary.completionRate, 100);
  });

  it('separates quotation currencies and excludes unsent drafts from submitted metrics', async () => {
    const res = await ownerAgent
      .get('/api/analytics/quotations?period=last_30_days')
      .set('x-workspace-id', workspace.id);
    assert.equal(res.status, 200);

    const data = res.body.data;
    assert.equal(data.counts.submittedInPeriod, 2);
    assert.equal(data.counts.draftsExcludedFromSent, 1);
    assert.equal(data.totalsByCurrency.length, 2);

    const inr = data.totalsByCurrency.find((c) => c.currency === 'INR');
    const usd = data.totalsByCurrency.find((c) => c.currency === 'USD');
    assert.equal(inr.acceptedValue, 40000);
    assert.equal(usd.pendingValue, 1500);
  });

  it('enforces RBAC on employee performance, saved reports, and CSV export', async () => {
    const ownerEmp = await ownerAgent
      .get('/api/analytics/employees?period=last_30_days')
      .set('x-workspace-id', workspace.id);
    assert.equal(ownerEmp.status, 200);
    assert.equal(ownerEmp.body.data.scope, 'WORKSPACE');
    assert.equal(ownerEmp.body.data.employees.length, 2);

    const memberEmp = await memberAgent
      .get('/api/analytics/employees?period=last_30_days')
      .set('x-workspace-id', workspace.id);
    assert.equal(memberEmp.status, 200);
    assert.equal(memberEmp.body.data.scope, 'SELF_ONLY');
    assert.equal(memberEmp.body.data.employees.length, 1);

    const memberExport = await memberAgent
      .get('/api/analytics/export?type=quotations')
      .set('x-workspace-id', workspace.id);
    assert.equal(memberExport.status, 403);

    const ownerExport = await ownerAgent
      .get('/api/analytics/export?type=quotations')
      .set('x-workspace-id', workspace.id);
    assert.equal(ownerExport.status, 200);
    assert.match(ownerExport.headers['content-type'], /text\/csv/);
  });

  it('validates custom report allowlist, persists saved reports, and isolates workspaces', async () => {
    const badAgg = await ownerAgent
      .post('/api/analytics/custom-reports/run')
      .set('x-workspace-id', workspace.id)
      .send({ dataSource: 'LEADS', aggregation: 'SUM', metricField: 'status', groupBy: 'status' });
    assert.equal(badAgg.status, 400);

    const badGroup = await ownerAgent
      .post('/api/analytics/custom-reports/run')
      .set('x-workspace-id', workspace.id)
      .send({ dataSource: 'LEADS', aggregation: 'COUNT', groupBy: 'passwordHash' });
    assert.equal(badGroup.status, 400);

    const saveRes = await ownerAgent
      .post('/api/analytics/custom-reports')
      .set('x-workspace-id', workspace.id)
      .send({
        name: 'Lead Value by Status',
        dataSource: 'LEADS',
        chartType: 'BAR',
        config: {
          dataSource: 'LEADS',
          aggregation: 'SUM',
          metricField: 'estimatedValue',
          groupBy: 'status',
          period: 'last_30_days',
        },
      });
    assert.equal(saveRes.status, 201);
    savedReportId = saveRes.body.data.report.id;

    const outsiderGet = await outsiderAgent
      .get(`/api/analytics/custom-reports/${savedReportId}`)
      .set('x-workspace-id', outsiderWorkspaceId);
    assert.equal(outsiderGet.status, 404);
  });

  it('supports Phase 5.8 AI Copilot analytics read-only tools', async () => {
    const ovTool = readOnlyToolDefinitions.find((t) => t.name === 'get_crm_overview_analytics');
    const qTool = readOnlyToolDefinitions.find((t) => t.name === 'get_quotation_analytics');
    const repTool = readOnlyToolDefinitions.find((t) => t.name === 'get_custom_crm_report');
    assert.ok(ovTool && qTool && repTool);

    const ov = await ovTool.execute({ period: 'last_30_days' }, { workspace, user: ownerUser, role: 'OWNER' });
    assert.equal(ov.leads.wonTotal, 1);

    const qa = await qTool.execute({ period: 'last_30_days' }, { workspace, user: ownerUser, role: 'OWNER' });
    assert.equal(qa.counts.submittedInPeriod, 2);

    const custom = await repTool.execute(
      { dataSource: 'LEADS', aggregation: 'SUM', metricField: 'estimatedValue', groupBy: 'status' },
      { workspace, user: ownerUser, role: 'OWNER' }
    );
    assert.equal(custom.totalRecords, 2);
  });
});
