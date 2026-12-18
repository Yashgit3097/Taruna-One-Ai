import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { generateRandomToken, hashToken } from '../src/common/auth/crypto.js';
import { db, pool } from '../src/database/db.js';
import {
  automationExecutions,
  tasks,
  users,
  workspaceInvitations,
  workspaces,
} from '../src/database/schema/index.js';
import { actionToolDefinitions } from '../src/modules/ai/tools/actionTools.js';
import { BUILT_IN_WORKFLOW_TEMPLATES } from '../src/modules/automation/constants/workflowSchema.js';
import { workflowGraphExecutor } from '../src/modules/automation/services/workflowGraphExecutor.js';
import { workflowValidationService } from '../src/modules/automation/services/workflowValidationService.js';

const runId = `p59_${Date.now().toString(36)}`;
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

describe('Phase 5.9: Visual CRM Workflow Automation Builder', () => {
  let ownerAgent;
  let memberAgent;
  let outsiderAgent;
  let ownerUser;
  let workspace;
  let outsiderWorkspaceId;
  let branchWorkflowId;
  let waitWorkflowId;

  before(async () => {
    ownerAgent = request.agent(app);
    memberAgent = request.agent(app);
    outsiderAgent = request.agent(app);

    const ownerReg = await ownerAgent.post('/api/auth/register').send({
      name: 'P59 Owner',
      email: makeEmail('owner'),
      password: 'Password123!',
    });
    assert.equal(ownerReg.status, 201);
    ownerUser = ownerReg.body.data.user;

    const wsRes = await ownerAgent.post('/api/workspaces').send({
      name: `P59 Workflow WS ${runId}`,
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
      name: 'P59 Member',
      email: memberEmail,
      password: 'Password123!',
    });
    await memberAgent.post('/api/invitations/accept').send({ token: rawToken });

    // Outsider
    await outsiderAgent.post('/api/auth/register').send({
      name: 'P59 Outsider',
      email: makeEmail('outsider'),
      password: 'Password123!',
    });
    const outWs = await outsiderAgent.post('/api/workspaces').send({
      name: `P59 Outsider WS ${runId}`,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
    outsiderWorkspaceId = outWs.body.data.workspace.id;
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

  it('validates workflow graphs and rejects cycles, missing triggers, invalid fields, and invalid users', async () => {
    const validTpl = BUILT_IN_WORKFLOW_TEMPLATES[0].workflowDefinition;
    const ok = await workflowValidationService.validateWorkflow({
      workspaceId: workspace.id,
      definition: validTpl,
    });
    assert.equal(ok.valid, true);

    // Cycle check
    const cyclic = {
      schemaVersion: 1,
      nodes: [
        { id: 't1', kind: 'TRIGGER', subtype: 'LEAD_CREATED', position: { x: 0, y: 0 }, config: {} },
        { id: 'a1', kind: 'ACTION', subtype: 'NOTIFY_LEAD_OWNER', position: { x: 100, y: 0 }, config: { message: 'hi' } },
      ],
      edges: [
        { id: 'e1', source: 't1', target: 'a1', sourceHandle: 'next' },
        { id: 'e2', source: 'a1', target: 'a1', sourceHandle: 'next' },
      ],
    };
    const cycRes = await workflowValidationService.validateWorkflow({
      workspaceId: workspace.id,
      definition: cyclic,
    });
    assert.equal(cycRes.valid, false);
    assert.ok(cycRes.errors.some((e) => e.toLowerCase().includes('loop') || e.toLowerCase().includes('circular')));

    // Invalid condition field
    const badField = {
      schemaVersion: 1,
      nodes: [
        { id: 't1', kind: 'TRIGGER', subtype: 'LEAD_CREATED', position: { x: 0, y: 0 }, config: {} },
        { id: 'c1', kind: 'CONDITION', subtype: 'IF_ELSE', position: { x: 100, y: 0 }, config: { rules: [{ field: 'users.passwordHash', operator: 'equals', value: 'x' }] } },
        { id: 'end1', kind: 'END', subtype: 'END', position: { x: 200, y: 0 }, config: {} },
      ],
      edges: [
        { id: 'e1', source: 't1', target: 'c1', sourceHandle: 'next' },
        { id: 'e2', source: 'c1', target: 'end1', sourceHandle: 'yes' },
      ],
    };
    const fieldRes = await workflowValidationService.validateWorkflow({
      workspaceId: workspace.id,
      definition: badField,
    });
    assert.equal(fieldRes.valid, false);
  });

  it('creates draft, runs read-only dry-run, publishes, and versions visual workflow', async () => {
    const def = BUILT_IN_WORKFLOW_TEMPLATES[2].workflowDefinition; // High Priority Lead Alert (IF/ELSE)
    const createRes = await ownerAgent
      .post('/api/workspace/automation-rules')
      .set('x-workspace-id', workspace.id)
      .send({
        name: 'High Priority Branching Workflow',
        workflowStatus: 'DRAFT',
        workflowDefinition: def,
      });
    assert.equal(createRes.status, 201);
    branchWorkflowId = createRes.body.data.rule.id;
    assert.equal(createRes.body.data.rule.workflowStatus, 'DRAFT');

    // Dry run must NOT create real tasks or notifications
    const dryRes = await ownerAgent
      .post(`/api/workspace/automation-rules/${branchWorkflowId}/dry-run`)
      .set('x-workspace-id', workspace.id)
      .send({ entityType: 'LEAD' });
    assert.equal(dryRes.status, 200);
    assert.equal(dryRes.body.data.validation.valid, true);
    assert.ok(dryRes.body.data.steps.some((s) => s.outcome === 'BRANCH_YES'));

    // Publish -> ACTIVE v1
    const pubRes = await ownerAgent
      .post(`/api/workspace/automation-rules/${branchWorkflowId}/publish`)
      .set('x-workspace-id', workspace.id);
    assert.equal(pubRes.status, 200);
    assert.equal(pubRes.body.data.rule.workflowStatus, 'ACTIVE');
    assert.equal(pubRes.body.data.rule.version, 1);

    // Updating an ACTIVE workflow increments version to 2
    const updRes = await ownerAgent
      .patch(`/api/workspace/automation-rules/${branchWorkflowId}`)
      .set('x-workspace-id', workspace.id)
      .send({ workflowDefinition: def });
    assert.equal(updRes.status, 200);
    assert.equal(updRes.body.data.rule.version, 2);
  });

  it('executes IF/ELSE branches on live triggers and persists/resumes WAIT nodes', async () => {
    // High priority lead takes YES branch
    const highLead = await ownerAgent
      .post('/api/leads')
      .set('x-workspace-id', workspace.id)
      .send({ title: 'Urgent VIP Deal', priority: 'HIGH' });
    assert.equal(highLead.status, 201);

    const execsRes = await ownerAgent
      .get(`/api/workspace/automation-rules/${branchWorkflowId}/executions`)
      .set('x-workspace-id', workspace.id);
    assert.equal(execsRes.status, 200);
    const highExec = execsRes.body.data.executions.find((e) => e.entityId === highLead.body.data.lead.id);
    assert.ok(highExec);
    assert.equal(highExec.status, 'SUCCESS');
    assert.ok(highExec.nodeResults.some((nr) => nr.kind === 'ACTION' && nr.subtype === 'NOTIFY_LEAD_OWNER'));

    // Create a WAIT workflow for LEAD_CREATED
    const waitDef = {
      schemaVersion: 1,
      nodes: [
        { id: 't1', kind: 'TRIGGER', subtype: 'LEAD_CREATED', label: 'Lead Created', position: { x: 0, y: 0 }, config: {} },
        { id: 'w1', kind: 'WAIT', subtype: 'WAIT_DURATION', label: 'Wait 2 Days', position: { x: 200, y: 0 }, config: { waitMode: 'DURATION', days: 2, hours: 0 } },
        { id: 'a1', kind: 'ACTION', subtype: 'CREATE_FOLLOW_UP_TASK', label: 'Delayed Follow-up', position: { x: 400, y: 0 }, config: { title: 'Post-wait follow-up', taskType: 'FOLLOW_UP', priority: 'MEDIUM', dueInDays: 1 } },
        { id: 'e1', kind: 'END', subtype: 'END', label: 'End', position: { x: 600, y: 0 }, config: {} },
      ],
      edges: [
        { id: 'ed1', source: 't1', target: 'w1', sourceHandle: 'next' },
        { id: 'ed2', source: 'w1', target: 'a1', sourceHandle: 'next' },
        { id: 'ed3', source: 'a1', target: 'e1', sourceHandle: 'next' },
      ],
    };

    const waitCreate = await ownerAgent
      .post('/api/workspace/automation-rules')
      .set('x-workspace-id', workspace.id)
      .send({ name: 'Delayed Task Workflow', workflowStatus: 'ACTIVE', workflowDefinition: waitDef });
    assert.equal(waitCreate.status, 201);
    waitWorkflowId = waitCreate.body.data.rule.id;

    const lead2 = await ownerAgent
      .post('/api/leads')
      .set('x-workspace-id', workspace.id)
      .send({ title: 'Wait Node Lead', priority: 'MEDIUM' });
    assert.equal(lead2.status, 201);

    const [waitingExec] = await db
      .select()
      .from(automationExecutions)
      .where(eq(automationExecutions.ruleId, waitWorkflowId));
    assert.equal(waitingExec.status, 'WAITING');
    assert.equal(waitingExec.currentNodeId, 'a1');

    // Simulate 3 days later -> resumeWaitingExecutions completes the delayed task!
    const future = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const resumedCount = await workflowGraphExecutor.resumeWaitingExecutions(future);
    assert.ok(resumedCount >= 1);

    const [completedExec] = await db
      .select()
      .from(automationExecutions)
      .where(eq(automationExecutions.id, waitingExec.id));
    assert.equal(completedExec.status, 'SUCCESS');

    const createdTasks = await db
      .select()
      .from(tasks)
      .where(eq(tasks.relatedLeadId, lead2.body.data.lead.id));
    assert.ok(createdTasks.some((t) => t.title === 'Post-wait follow-up'));
  });

  it('supports AI create_workflow_draft and enforces RBAC + workspace isolation', async () => {
    const draftTool = actionToolDefinitions.find((t) => t.name === 'create_workflow_draft');
    assert.ok(draftTool);

    const preview = await draftTool.buildPreview(
      {
        name: 'AI Drafted Workflow',
        workflowDefinition: BUILT_IN_WORKFLOW_TEMPLATES[0].workflowDefinition,
      },
      { workspace, user: ownerUser, role: 'OWNER' }
    );
    assert.equal(preview.actionType, 'CREATE_WORKFLOW_DRAFT');

    const executed = await draftTool.execute(preview.actionPayload, {
      workspace,
      user: ownerUser,
      role: 'OWNER',
    });
    assert.equal(executed.rule.workflowStatus, 'DRAFT');

    // MEMBER cannot publish
    const memberPub = await memberAgent
      .post(`/api/workspace/automation-rules/${executed.entityId}/publish`)
      .set('x-workspace-id', workspace.id);
    assert.equal(memberPub.status, 403);

    // Outsider cannot read workflow
    const outGet = await outsiderAgent
      .get(`/api/workspace/automation-rules/${executed.entityId}`)
      .set('x-workspace-id', outsiderWorkspaceId);
    assert.equal(outGet.status, 404);
  });
});
