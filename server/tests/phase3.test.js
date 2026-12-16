import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { generateRandomToken, hashToken } from '../src/common/auth/crypto.js';
import { db, pool } from '../src/database/db.js';
import {
  notifications,
  tasks,
  users,
  workspaceInvitations,
  workspaces,
} from '../src/database/schema/index.js';
import { processDueReminders } from '../src/modules/notifications/services/reminderScheduler.js';

const runId = `p3_${Date.now().toString(36)}`;
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

describe('Phase 3: Tasks, Follow-ups, Reminders & Notifications', () => {
  let ownerAgent;
  let memberAgent;
  let outsiderAgent;
  let ownerUserId;
  let memberUserId;
  let outsiderUserId;
  let workspaceId;
  let outsiderWorkspaceId;
  let contactId;
  let leadId;
  let outsiderContactId;
  let generalTaskId;
  let followUpTaskId;

  before(async () => {
    ownerAgent = request.agent(app);
    memberAgent = request.agent(app);
    outsiderAgent = request.agent(app);

    const ownerReg = await ownerAgent.post('/api/auth/register').send({
      name: 'P3 Owner',
      email: makeEmail('p3_owner'),
      password: 'StrongPassword#123',
    });
    ownerUserId = ownerReg.body.data.user.id;

    const wsRes = await ownerAgent.post('/api/workspaces').send({
      name: `P3 Workspace ${runId}`,
      timezone: 'Asia/Kolkata',
      currency: 'INR',
    });
    workspaceId = wsRes.body.data.workspace.id;

    const memberEmail = makeEmail('p3_member');
    await ownerAgent
      .post(`/api/workspaces/${workspaceId}/invitations`)
      .send({ email: memberEmail, role: 'MEMBER' });

    const [inv] = await db
      .select()
      .from(workspaceInvitations)
      .where(eq(workspaceInvitations.workspaceId, workspaceId));

    const rawToken = generateRandomToken(32);
    await db
      .update(workspaceInvitations)
      .set({ tokenHash: hashToken(rawToken) })
      .where(eq(workspaceInvitations.id, inv.id));

    const memberReg = await memberAgent.post('/api/auth/register').send({
      name: 'P3 Member',
      email: memberEmail,
      password: 'StrongPassword#123',
    });
    memberUserId = memberReg.body.data.user.id;
    await memberAgent.post('/api/invitations/accept').send({ token: rawToken });

    const outsiderReg = await outsiderAgent.post('/api/auth/register').send({
      name: 'P3 Outsider',
      email: makeEmail('p3_outsider'),
      password: 'StrongPassword#123',
    });
    outsiderUserId = outsiderReg.body.data.user.id;

    const outWs = await outsiderAgent.post('/api/workspaces').send({
      name: `Outsider WS ${runId}`,
    });
    outsiderWorkspaceId = outWs.body.data.workspace.id;

    const outContact = await outsiderAgent
      .post('/api/contacts')
      .set('x-workspace-id', outsiderWorkspaceId)
      .send({ firstName: 'OutsiderContact' });
    outsiderContactId = outContact.body.data.contact.id;

    const cRes = await ownerAgent
      .post('/api/contacts')
      .set('x-workspace-id', workspaceId)
      .send({ firstName: 'ABC', lastName: 'Manufacturing', contactType: 'COMPANY' });
    contactId = cRes.body.data.contact.id;

    const lRes = await ownerAgent
      .post('/api/leads')
      .set('x-workspace-id', workspaceId)
      .send({ title: 'ABC Machinery Deal', contactId, estimatedValue: 500000 });
    leadId = lRes.body.data.lead.id;
  });

  after(async () => {
    if (createdEmails.length > 0) {
      const testUsers = await db
        .select({ id: users.id })
        .from(users)
        .where(inArray(users.email, createdEmails));
      const userIds = testUsers.map((u) => u.id);
      if (userIds.length > 0) {
        await db.delete(workspaces).where(inArray(workspaces.ownerId, userIds));
        await db.delete(users).where(inArray(users.id, userIds));
      }
    }
    await pool.end();
  });

  it('creates general, contact-linked, and lead-linked tasks and rejects invalid schedules', async () => {
    const due = new Date(Date.now() + 86400_000).toISOString();
    const badReminder = new Date(Date.now() + 2 * 86400_000).toISOString();

    const invalidSched = await ownerAgent
      .post('/api/tasks')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Bad schedule',
        dueAt: due,
        reminderAt: badReminder,
      });
    assert.equal(invalidSched.status, 400);
    assert.equal(invalidSched.body.error.code, 'INVALID_SCHEDULE');

    const gRes = await ownerAgent
      .post('/api/tasks')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Internal weekly review',
        taskType: 'GENERAL',
        priority: 'LOW',
        dueAt: due,
      });
    assert.equal(gRes.status, 201);
    generalTaskId = gRes.body.data.task.id;
    assert.equal(gRes.body.data.task.relatedEntityType, 'NONE');

    const cTask = await ownerAgent
      .post('/api/tasks')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Send brochure to ABC',
        taskType: 'EMAIL',
        relatedEntityType: 'CONTACT',
        relatedContactId: contactId,
        assignedTo: memberUserId,
        dueAt: due,
      });
    assert.equal(cTask.status, 201);
    assert.equal(cTask.body.data.task.relatedContact.id, contactId);

    const lTask = await ownerAgent
      .post('/api/tasks')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Follow-up call on ABC quote',
        taskType: 'CALL',
        priority: 'HIGH',
        relatedEntityType: 'LEAD',
        relatedLeadId: leadId,
        assignedTo: memberUserId,
        dueAt: due,
      });
    assert.equal(lTask.status, 201);
    followUpTaskId = lTask.body.data.task.id;
    assert.equal(lTask.body.data.task.relatedLead.id, leadId);
  });

  it('supports listing, searching, filtering, pagination, and dashboard summary', async () => {
    const res = await ownerAgent
      .get('/api/tasks?q=brochure&taskType=EMAIL&includeSummary=true&page=1&limit=10')
      .set('x-workspace-id', workspaceId);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.items.length, 1);
    assert.ok(res.body.data.summary);
  });

  it('completes a task with completionNote and records it in CRM lead activity & detail', async () => {
    const comp = await memberAgent
      .post(`/api/tasks/${followUpTaskId}/complete`)
      .set('x-workspace-id', workspaceId)
      .send({ completionNote: 'Called customer. Customer requested a quotation by Friday.' });

    assert.equal(comp.status, 200);
    assert.equal(comp.body.data.task.status, 'COMPLETED');
    assert.equal(
      comp.body.data.task.completionNote,
      'Called customer. Customer requested a quotation by Friday.'
    );

    const leadDetail = await ownerAgent
      .get(`/api/leads/${leadId}`)
      .set('x-workspace-id', workspaceId);
    assert.equal(leadDetail.status, 200);
    assert.ok(leadDetail.body.data.relatedTasks.some((t) => t.id === followUpTaskId));
    assert.ok(
      leadDetail.body.data.activities.some((a) =>
        a.summary.includes('Customer requested a quotation by Friday')
      )
    );

    const contactDetail = await ownerAgent
      .get(`/api/contacts/${contactId}`)
      .set('x-workspace-id', workspaceId);
    assert.equal(contactDetail.status, 200);
    assert.ok(contactDetail.body.data.relatedTasks.length >= 1);
  });

  it('enforces workspace isolation and RBAC for tasks', async () => {
    // Cross-workspace task read
    const crossTask = await outsiderAgent.get(`/api/tasks/${generalTaskId}`);
    assert.equal(crossTask.status, 404);

    // Cross-workspace contact link
    const crossLink = await ownerAgent
      .post('/api/tasks')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Cross link attempt',
        relatedEntityType: 'CONTACT',
        relatedContactId: outsiderContactId,
      });
    assert.equal(crossLink.status, 400);

    // Invalid assignee from another workspace
    const badAssignee = await ownerAgent
      .post('/api/tasks')
      .set('x-workspace-id', workspaceId)
      .send({ title: 'Bad assignee', assignedTo: outsiderUserId });
    assert.equal(badAssignee.status, 400);

    // MEMBER cannot assign to another user
    const memberAssign = await memberAgent
      .post('/api/tasks')
      .set('x-workspace-id', workspaceId)
      .send({ title: 'Member assign', assignedTo: ownerUserId });
    assert.equal(memberAssign.status, 403);

    // MEMBER cannot update a task they neither created nor are assigned to
    const memberEditOther = await memberAgent
      .patch(`/api/tasks/${generalTaskId}`)
      .set('x-workspace-id', workspaceId)
      .send({ title: 'Unauthorized edit' });
    assert.equal(memberEditOther.status, 403);

    // MEMBER cannot delete task
    const memberDelete = await memberAgent
      .delete(`/api/tasks/${followUpTaskId}`)
      .set('x-workspace-id', workspaceId);
    assert.equal(memberDelete.status, 403);
  });

  it('processes persistent reminders idempotently, respects rescheduling/completion, and isolates notifications', async () => {
    const pastReminder = new Date(Date.now() - 60_000).toISOString();
    const futureDue = new Date(Date.now() + 3600_000).toISOString();

    // Create task with due reminder for member
    const tRes = await ownerAgent
      .post('/api/tasks')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Call client for quote',
        taskType: 'CALL',
        assignedTo: memberUserId,
        dueAt: futureDue,
        reminderAt: pastReminder,
      });
    assert.equal(tRes.status, 201);
    const reminderTaskId = tRes.body.data.task.id;

    // Create cancelled task with past reminder (must NOT notify)
    const cancelRes = await ownerAgent
      .post('/api/tasks')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Cancelled reminder task',
        status: 'CANCELLED',
        assignedTo: memberUserId,
        dueAt: futureDue,
        reminderAt: pastReminder,
      });
    assert.equal(cancelRes.status, 201);

    // Concurrent worker execution must not produce duplicates
    await Promise.all([processDueReminders(), processDueReminders()]);

    const memberNotifs = await memberAgent
      .get('/api/notifications')
      .set('x-workspace-id', workspaceId);
    assert.equal(memberNotifs.status, 200);
    const matching = memberNotifs.body.data.items.filter((n) => n.entityId === reminderTaskId);
    assert.equal(matching.length, 1);
    assert.equal(
      memberNotifs.body.data.items.some((n) => n.entityId === cancelRes.body.data.task.id),
      false
    );

    // Owner cannot see or mark Member's notification as read
    const ownerNotifRead = await ownerAgent
      .patch(`/api/notifications/${matching[0].id}/read`)
      .set('x-workspace-id', workspaceId);
    assert.equal(ownerNotifRead.status, 404);

    // Member unread count and mark-all-read
    const unreadRes = await memberAgent
      .get('/api/notifications/unread-count')
      .set('x-workspace-id', workspaceId);
    assert.equal(unreadRes.status, 200);
    assert.ok(unreadRes.body.data.unreadCount >= 1);

    const markAll = await memberAgent
      .patch('/api/notifications/read-all')
      .set('x-workspace-id', workspaceId);
    assert.equal(markAll.status, 200);

    // Reschedule reminder resets reminderProcessedAt and fires again when due
    const newReminder = new Date(Date.now() - 30_000).toISOString();
    const resched = await ownerAgent
      .patch(`/api/tasks/${reminderTaskId}/reschedule`)
      .set('x-workspace-id', workspaceId)
      .send({ dueAt: futureDue, reminderAt: newReminder });
    assert.equal(resched.status, 200);
    assert.equal(resched.body.data.task.reminderProcessedAt, null);

    await processDueReminders();
    const afterResched = await memberAgent
      .get('/api/notifications')
      .set('x-workspace-id', workspaceId);
    assert.equal(
      afterResched.body.data.items.filter((n) => n.entityId === reminderTaskId).length,
      2
    );

    // Owner can delete task
    const delRes = await ownerAgent
      .delete(`/api/tasks/${reminderTaskId}`)
      .set('x-workspace-id', workspaceId);
    assert.equal(delRes.status, 200);
  });
});
