import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { generateRandomToken, hashToken } from '../src/common/auth/crypto.js';
import { db, pool } from '../src/database/db.js';
import {
  leads,
  tasks,
  users,
  workspaceInvitations,
  workspaces,
} from '../src/database/schema/index.js';
import { actionToolDefinitions } from '../src/modules/ai/tools/actionTools.js';
import { readOnlyToolDefinitions } from '../src/modules/ai/tools/readOnlyTools.js';
import { automationEngineService } from '../src/modules/automation/services/automationEngineService.js';
import { leadScoringService } from '../src/modules/automation/services/leadScoringService.js';
import { relationshipHealthService } from '../src/modules/automation/services/relationshipHealthService.js';

const runId = `p57_${Date.now().toString(36)}`;
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

describe('Phase 5.7: AI-Powered CRM Automation & Smart Follow-up Intelligence', () => {
  let ownerAgent;
  let memberAgent;
  let outsiderAgent;
  let ownerUser;
  let workspace;
  let outsiderWorkspaceId;
  let contactId;
  let staleLeadId;
  let wonLeadId;

  before(async () => {
    ownerAgent = request.agent(app);
    memberAgent = request.agent(app);
    outsiderAgent = request.agent(app);

    const ownerReg = await ownerAgent.post('/api/auth/register').send({
      name: 'P57 Owner',
      email: makeEmail('owner'),
      password: 'Password123!',
    });
    assert.equal(ownerReg.status, 201);
    ownerUser = ownerReg.body.data.user;

    const wsRes = await ownerAgent.post('/api/workspaces').send({
      name: `P57 CRM Automation ${runId}`,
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
      name: 'P57 Member',
      email: memberEmail,
      password: 'Password123!',
    });
    await memberAgent.post('/api/invitations/accept').send({ token: rawToken });

    // Outsider workspace
    await outsiderAgent.post('/api/auth/register').send({
      name: 'P57 Outsider',
      email: makeEmail('outsider'),
      password: 'Password123!',
    });
    const outWs = await outsiderAgent.post('/api/workspaces').send({
      name: `P57 Outsider WS ${runId}`,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
    outsiderWorkspaceId = outWs.body.data.workspace.id;

    // Seed contact & leads
    const contactRes = await ownerAgent
      .post('/api/contacts')
      .set('x-workspace-id', workspace.id)
      .send({
        firstName: 'Aarav',
        lastName: 'Mehta',
        companyName: 'Apex Systems',
        email: `aarav.${runId}@apex.example`,
        contactType: 'PERSON',
      });
    assert.equal(contactRes.status, 201);
    contactId = contactRes.body.data.contact.id;

    const leadRes = await ownerAgent
      .post('/api/leads')
      .set('x-workspace-id', workspace.id)
      .send({
        title: 'Apex Enterprise Rollout',
        contactId,
        priority: 'HIGH',
        estimatedValue: 250000,
        status: 'PROPOSAL',
      });
    assert.equal(leadRes.status, 201);
    staleLeadId = leadRes.body.data.lead.id;

    const wonRes = await ownerAgent
      .post('/api/leads')
      .set('x-workspace-id', workspace.id)
      .send({
        title: 'Closed Won Deal',
        contactId,
        priority: 'LOW',
        status: 'WON',
      });
    assert.equal(wonRes.status, 201);
    wonLeadId = wonRes.body.data.lead.id;

    // Backdate leads so stale detection triggers (10 days old, past 2-day grace & 7-day threshold)
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    await db
      .update(leads)
      .set({ createdAt: tenDaysAgo })
      .where(inArray(leads.id, [staleLeadId, wonLeadId]));

    // Create an overdue task for staleLeadId
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    await db.insert(tasks).values({
      workspaceId: workspace.id,
      title: 'Overdue Proposal Call',
      taskType: 'CALL',
      priority: 'HIGH',
      status: 'TODO',
      assignedTo: ownerUser.id,
      createdBy: ownerUser.id,
      relatedLeadId: staleLeadId,
      relatedContactId: contactId,
      dueAt: twoDaysAgo,
    });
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

  it('computes deterministic explainable lead scores and contact relationship health', () => {
    const now = new Date();
    const tenDaysAgo = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);

    const score = leadScoringService.scoreLead({
      lead: { createdAt: tenDaysAgo, priority: 'HIGH', estimatedValue: 150000 },
      lastMeaningfulAt: null,
      overdueTasks: 2,
      pendingTasks: 0,
      awaitingQuotations: 1,
      now,
    });
    assert.equal(score.category, 'HIGH');
    assert.ok(score.score >= 45);
    assert.ok(score.reasons.some((r) => r.includes('overdue')));
    assert.ok(score.reasons.some((r) => r.includes('No meaningful contact')));

    const health = relationshipHealthService.evaluateContact({
      contact: { createdAt: tenDaysAgo },
      overdueTasks: 2,
      unansweredQuotations: 1,
      now,
    });
    assert.equal(health.status, 'AT_RISK');
    assert.ok(health.reasons.length >= 2);
  });

  it('returns follow-up intelligence, stale leads (excluding WON), and inbox tabs', async () => {
    const intelRes = await ownerAgent
      .get('/api/crm/follow-ups/intelligence')
      .set('x-workspace-id', workspace.id);
    assert.equal(intelRes.status, 200);
    const intel = intelRes.body.data;
    assert.ok(intel.counts.overdue >= 1);
    assert.ok(intel.staleLeads.some((l) => l.id === staleLeadId));
    assert.equal(
      intel.staleLeads.some((l) => l.id === wonLeadId),
      false
    );

    const inboxRes = await ownerAgent
      .get('/api/crm/follow-ups/inbox?tab=overdue')
      .set('x-workspace-id', workspace.id);
    assert.equal(inboxRes.status, 200);
    assert.ok(inboxRes.body.data.items.some((t) => t.title === 'Overdue Proposal Call'));
  });

  it('converts and dismisses Next Best Action recommendations without duplicates', async () => {
    const leadIntelRes = await ownerAgent
      .get(`/api/crm/leads/${staleLeadId}/intelligence`)
      .set('x-workspace-id', workspace.id);
    assert.equal(leadIntelRes.status, 200);
    const recs = leadIntelRes.body.data.recommendations;
    assert.ok(recs.length >= 1);

    const targetRec = recs[0];
    const convertRes = await ownerAgent
      .post(`/api/crm/LEAD/${staleLeadId}/recommendations/convert`)
      .set('x-workspace-id', workspace.id)
      .send({
        recommendationKey: targetRec.recommendationKey,
        title: targetRec.suggestedAction,
        reason: targetRec.reason,
        taskType: targetRec.activityType,
        priority: targetRec.priority,
      });
    assert.equal(convertRes.status, 201);
    assert.ok(convertRes.body.data.task.id);

    // Duplicate conversion must fail
    const dupRes = await ownerAgent
      .post(`/api/crm/LEAD/${staleLeadId}/recommendations/convert`)
      .set('x-workspace-id', workspace.id)
      .send({
        recommendationKey: targetRec.recommendationKey,
        title: targetRec.suggestedAction,
      });
    assert.equal(dupRes.status, 400);

    // Dismissing hides recommendation
    if (recs[1]) {
      const disRes = await ownerAgent
        .post(`/api/crm/LEAD/${staleLeadId}/recommendations/dismiss`)
        .set('x-workspace-id', workspace.id)
        .send({ recommendationKey: recs[1].recommendationKey });
      assert.equal(disRes.status, 200);
    }
  });

  it('executes workspace automation rules idempotently and enforces RBAC + workspace isolation', async () => {
    // MEMBER cannot create automation rules
    const memberCreate = await memberAgent
      .post('/api/workspace/automation-rules')
      .set('x-workspace-id', workspace.id)
      .send({
        name: 'Member Unauthorized Rule',
        triggerType: 'LEAD_CREATED',
        actions: [{ type: 'CREATE_FOLLOW_UP_TASK', dueInDays: 1 }],
      });
    assert.equal(memberCreate.status, 403);

    // OWNER creates LEAD_CREATED rule
    const ruleRes = await ownerAgent
      .post('/api/workspace/automation-rules')
      .set('x-workspace-id', workspace.id)
      .send({
        name: 'Auto First Follow-up',
        triggerType: 'LEAD_CREATED',
        conditions: { requireNoOpenTask: true },
        actions: [{ type: 'CREATE_FOLLOW_UP_TASK', taskType: 'FOLLOW_UP', priority: 'MEDIUM', dueInDays: 1 }],
      });
    assert.equal(ruleRes.status, 201);
    const ruleId = ruleRes.body.data.rule.id;

    // Creating a new lead automatically triggers the rule
    const newLeadRes = await ownerAgent
      .post('/api/leads')
      .set('x-workspace-id', workspace.id)
      .send({
        title: 'Automation Triggered Lead',
        priority: 'MEDIUM',
      });
    assert.equal(newLeadRes.status, 201);
    const newLeadId = newLeadRes.body.data.lead.id;

    const execRes = await ownerAgent
      .get(`/api/workspace/automation-rules/${ruleId}/executions`)
      .set('x-workspace-id', workspace.id);
    assert.equal(execRes.status, 200);
    assert.ok(execRes.body.data.executions.some((e) => e.entityId === newLeadId && e.status === 'SUCCESS'));

    // Re-dispatching same triggerEventId must skip idempotently
    const dupExec = await automationEngineService.dispatchTrigger({
      workspaceId: workspace.id,
      triggerType: 'LEAD_CREATED',
      triggerEventId: `lead_created:${newLeadId}`,
      entityType: 'LEAD',
      entityId: newLeadId,
      context: { entityTitle: 'Automation Triggered Lead', ownerUserId: ownerUser.id },
    });
    assert.equal(dupExec[0].status, 'DUPLICATE_SKIPPED');

    // Outsider cannot inspect this rule's executions
    const outRes = await outsiderAgent
      .get(`/api/workspace/automation-rules/${ruleId}/executions`)
      .set('x-workspace-id', outsiderWorkspaceId);
    assert.equal(outRes.status, 200);
    assert.equal(outRes.body.data.executions.length, 0);
  });

  it('supports Phase 5.7 AI Copilot daily plan, priority explanation, and bulk task confirmation', async () => {
    const dailyTool = readOnlyToolDefinitions.find((t) => t.name === 'get_daily_follow_up_plan');
    const priorityTool = readOnlyToolDefinitions.find((t) => t.name === 'get_lead_priority_explanation');
    const bulkTool = actionToolDefinitions.find((t) => t.name === 'bulk_create_follow_up_tasks');
    assert.ok(dailyTool && priorityTool && bulkTool);

    const plan = await dailyTool.execute({}, { workspace, user: ownerUser, role: 'OWNER' });
    assert.ok(plan.counts.staleLeads >= 1);

    const prio = await priorityTool.execute(
      { leadId: staleLeadId },
      { workspace, user: ownerUser, role: 'OWNER' }
    );
    assert.equal(prio.category, 'HIGH');

    const bulkPreview = await bulkTool.buildPreview(
      { filterMode: 'STALE_LEADS', dueInDays: 1, taskType: 'FOLLOW_UP' },
      { workspace, user: ownerUser, role: 'OWNER' }
    );
    assert.equal(bulkPreview.actionType, 'BULK_CREATE_FOLLOW_UP_TASKS');
    assert.ok(bulkPreview.actionPayload.targetTasks.length >= 1);

    const execResult = await bulkTool.execute(bulkPreview.actionPayload, {
      workspace,
      user: ownerUser,
      role: 'OWNER',
    });
    assert.ok(execResult.createdCount >= 1);
  });
});
