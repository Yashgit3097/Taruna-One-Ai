import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { generateRandomToken, hashToken } from '../src/common/auth/crypto.js';
import { db, pool } from '../src/database/db.js';
import { users, workspaceInvitations, workspaces } from '../src/database/schema/index.js';

const runId = `p2_${Date.now().toString(36)}`;
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

describe('Phase 2 CRM Core: Contacts & Leads', () => {
  let ownerAgent;
  let memberAgent;
  let outsiderAgent;
  let ownerEmail;
  let memberEmail;
  let outsiderEmail;
  let ownerUserId;
  let memberUserId;
  let outsiderUserId;
  let workspaceId;
  let contactId;
  let leadId;

  before(async () => {
    ownerAgent = request.agent(app);
    memberAgent = request.agent(app);
    outsiderAgent = request.agent(app);

    ownerEmail = makeEmail('crm_owner');
    memberEmail = makeEmail('crm_member');
    outsiderEmail = makeEmail('crm_outsider');

    const ownerReg = await ownerAgent.post('/api/auth/register').send({
      name: 'CRM Owner',
      email: ownerEmail,
      password: 'StrongPassword#123',
    });
    ownerUserId = ownerReg.body.data.user.id;

    const wsRes = await ownerAgent.post('/api/workspaces').send({
      name: `CRM Workspace ${runId}`,
      currency: 'INR',
    });
    workspaceId = wsRes.body.data.workspace.id;

    // Invite member and accept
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
      name: 'CRM Member',
      email: memberEmail,
      password: 'StrongPassword#123',
    });
    memberUserId = memberReg.body.data.user.id;

    await memberAgent.post('/api/invitations/accept').send({ token: rawToken });

    // Outsider in a separate workspace
    const outsiderReg = await outsiderAgent.post('/api/auth/register').send({
      name: 'CRM Outsider',
      email: outsiderEmail,
      password: 'StrongPassword#123',
    });
    outsiderUserId = outsiderReg.body.data.user.id;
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

  describe('Contacts', () => {
    it('rejects unauthenticated and invalid contact creation', async () => {
      const unauth = await request(app)
        .post('/api/contacts')
        .set('x-workspace-id', workspaceId)
        .send({ firstName: 'Jane' });
      assert.equal(unauth.status, 401);

      const invalid = await ownerAgent
        .post('/api/contacts')
        .set('x-workspace-id', workspaceId)
        .send({ firstName: '', email: 'not-an-email' });
      assert.equal(invalid.status, 400);
    });

    it('rejects assigning a contact to a user from another workspace', async () => {
      const res = await ownerAgent
        .post('/api/contacts')
        .set('x-workspace-id', workspaceId)
        .send({
          firstName: 'External',
          lastName: 'User',
          assignedTo: outsiderUserId,
        });
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, 'INVALID_ASSIGNEE');
    });

    it('creates, lists, searches, filters, and updates a contact', async () => {
      const createRes = await ownerAgent
        .post('/api/contacts')
        .set('x-workspace-id', workspaceId)
        .send({
          firstName: 'Rohan',
          lastName: 'Mehta',
          companyName: 'Mehta Logistics',
          email: 'rohan@mehtalogistics.in',
          phone: '+91 98200 11223',
          contactType: 'PERSON',
          city: 'Mumbai',
          assignedTo: memberUserId,
          tags: ['vip', 'logistics'],
        });

      assert.equal(createRes.status, 201);
      contactId = createRes.body.data.contact.id;
      assert.equal(createRes.body.data.contact.fullName, 'Rohan Mehta');
      assert.equal(createRes.body.data.contact.assignee.id, memberUserId);

      // List & search
      const searchRes = await ownerAgent
        .get('/api/contacts?q=Mehta&contactType=PERSON')
        .set('x-workspace-id', workspaceId);
      assert.equal(searchRes.status, 200);
      assert.equal(searchRes.body.data.items.length, 1);
      assert.equal(searchRes.body.data.pagination.total, 1);

      // Update
      const updateRes = await ownerAgent
        .patch(`/api/contacts/${contactId}`)
        .set('x-workspace-id', workspaceId)
        .send({ jobTitle: 'Managing Director' });
      assert.equal(updateRes.status, 200);
      assert.equal(updateRes.body.data.contact.jobTitle, 'Managing Director');
    });

    it('blocks cross-workspace contact access and enforces delete permission', async () => {
      const crossGet = await outsiderAgent.get(`/api/contacts/${contactId}`);
      assert.equal(crossGet.status, 404);

      const memberDelete = await memberAgent
        .delete(`/api/contacts/${contactId}`)
        .set('x-workspace-id', workspaceId);
      assert.equal(memberDelete.status, 403);
    });
  });

  describe('Leads', () => {
    it('rejects invalid lead status and priority', async () => {
      const badStatus = await ownerAgent
        .post('/api/leads')
        .set('x-workspace-id', workspaceId)
        .send({ title: 'Bad Lead', status: 'INVALID_STAGE', priority: 'MEDIUM' });
      assert.equal(badStatus.status, 400);

      const badPriority = await ownerAgent
        .post('/api/leads')
        .set('x-workspace-id', workspaceId)
        .send({ title: 'Bad Lead', status: 'NEW', priority: 'URGENT' });
      assert.equal(badPriority.status, 400);
    });

    it('creates, filters, updates, and transitions lead through WON/LOST with activity log', async () => {
      const createRes = await ownerAgent
        .post('/api/leads')
        .set('x-workspace-id', workspaceId)
        .send({
          title: 'Annual Fleet Software Contract',
          contactId,
          companyName: 'Mehta Logistics',
          source: 'Referral',
          status: 'NEW',
          estimatedValue: 250000,
          priority: 'HIGH',
          assignedTo: memberUserId,
        });

      assert.equal(createRes.status, 201);
      leadId = createRes.body.data.lead.id;
      assert.equal(createRes.body.data.lead.estimatedValue, 250000);

      // Filter by priority & status
      const listRes = await ownerAgent
        .get('/api/leads?priority=HIGH&status=NEW')
        .set('x-workspace-id', workspaceId);
      assert.equal(listRes.status, 200);
      assert.equal(listRes.body.data.items.length, 1);

      // Stage transition to WON
      const wonRes = await memberAgent
        .patch(`/api/leads/${leadId}/status`)
        .set('x-workspace-id', workspaceId)
        .send({ status: 'WON' });
      assert.equal(wonRes.status, 200);
      assert.equal(wonRes.body.data.lead.status, 'WON');

      // Stage transition to LOST
      const lostRes = await ownerAgent
        .patch(`/api/leads/${leadId}/status`)
        .set('x-workspace-id', workspaceId)
        .send({ status: 'LOST' });
      assert.equal(lostRes.status, 200);
      assert.equal(lostRes.body.data.lead.status, 'LOST');

      // Verify activity timeline recorded transitions
      const detailRes = await ownerAgent
        .get(`/api/leads/${leadId}`)
        .set('x-workspace-id', workspaceId);
      assert.equal(detailRes.status, 200);
      assert.ok(detailRes.body.data.activities.length >= 3);
    });

    it('enforces leads.assign and leads.delete permissions and blocks cross-workspace access', async () => {
      // MEMBER cannot reassign a lead to another user
      const memberAssign = await memberAgent
        .patch(`/api/leads/${leadId}`)
        .set('x-workspace-id', workspaceId)
        .send({ assignedTo: ownerUserId });
      assert.equal(memberAssign.status, 403);

      // Outsider cannot read or delete
      const crossGet = await outsiderAgent.get(`/api/leads/${leadId}`);
      assert.equal(crossGet.status, 404);

      // MEMBER cannot delete lead
      const memberDelete = await memberAgent
        .delete(`/api/leads/${leadId}`)
        .set('x-workspace-id', workspaceId);
      assert.equal(memberDelete.status, 403);

      // OWNER can soft-delete lead and contact
      const ownerDeleteLead = await ownerAgent
        .delete(`/api/leads/${leadId}`)
        .set('x-workspace-id', workspaceId);
      assert.equal(ownerDeleteLead.status, 200);

      const getDeletedLead = await ownerAgent
        .get(`/api/leads/${leadId}`)
        .set('x-workspace-id', workspaceId);
      assert.equal(getDeletedLead.status, 404);

      const ownerDeleteContact = await ownerAgent
        .delete(`/api/contacts/${contactId}`)
        .set('x-workspace-id', workspaceId);
      assert.equal(ownerDeleteContact.status, 200);
    });
  });
});
