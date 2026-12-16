import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { generateRandomToken, hashToken } from '../src/common/auth/crypto.js';
import { db, pool } from '../src/database/db.js';
import { quotations, users, workspaceInvitations, workspaces } from '../src/database/schema/index.js';

const runId = `p51_${Date.now().toString(36)}`;
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

describe('Phase 5.1: Quotation Management Backend Foundation', () => {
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
  let quotationId;

  const issueDate = '2026-12-16';
  const validUntil = '2026-12-31';

  before(async () => {
    ownerAgent = request.agent(app);
    memberAgent = request.agent(app);
    outsiderAgent = request.agent(app);

    const ownerReg = await ownerAgent.post('/api/auth/register').send({
      name: 'P51 Owner',
      email: makeEmail('p51_owner'),
      password: 'StrongPassword#123',
    });
    ownerUserId = ownerReg.body.data.user.id;

    const wsRes = await ownerAgent.post('/api/workspaces').send({
      name: `P51 Workspace ${runId}`,
      currency: 'INR',
    });
    workspaceId = wsRes.body.data.workspace.id;

    const memberEmail = makeEmail('p51_member');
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
      name: 'P51 Member',
      email: memberEmail,
      password: 'StrongPassword#123',
    });
    memberUserId = memberReg.body.data.user.id;
    await memberAgent.post('/api/invitations/accept').send({ token: rawToken });

    const outReg = await outsiderAgent.post('/api/auth/register').send({
      name: 'P51 Outsider',
      email: makeEmail('p51_outsider'),
      password: 'StrongPassword#123',
    });
    outsiderUserId = outReg.body.data.user.id;
    const outWs = await outsiderAgent.post('/api/workspaces').send({ name: `Out WS ${runId}` });
    outsiderWorkspaceId = outWs.body.data.workspace.id;

    const outC = await outsiderAgent
      .post('/api/contacts')
      .set('x-workspace-id', outsiderWorkspaceId)
      .send({ firstName: 'Outsider', lastName: 'Co' });
    outsiderContactId = outC.body.data.contact.id;

    const cRes = await ownerAgent
      .post('/api/contacts')
      .set('x-workspace-id', workspaceId)
      .send({
        firstName: 'Asha',
        lastName: 'Verma',
        companyName: 'Verma Textiles',
        email: 'asha@vermatextiles.in',
        phone: '+91 98111 22334',
        city: 'Surat',
      });
    contactId = cRes.body.data.contact.id;

    const lRes = await ownerAgent
      .post('/api/leads')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Verma Textiles ERP Quote',
        contactId,
        estimatedValue: 100000,
      });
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

  it('validates items, monetary values, and validity dates', async () => {
    const emptyItems = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspaceId)
      .send({ title: 'Empty', issueDate, validUntil, items: [] });
    assert.equal(emptyItems.status, 400);

    const badDate = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Invalid Date',
        issueDate: '2026-12-20',
        validUntil: '2026-12-10',
        items: [{ name: 'Item', quantity: 1, unitPrice: 100 }],
      });
    assert.equal(badDate.status, 400);
    assert.equal(badDate.body.error.code, 'INVALID_VALIDITY_DATE');

    const negativePrice = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Negative Price',
        issueDate,
        validUntil,
        items: [{ name: 'Item', quantity: 1, unitPrice: -50 }],
      });
    assert.equal(negativePrice.status, 400);
  });

  it('creates quotation with decimal-safe calculations, snapshots customer, and creates version & activity', async () => {
    // Item 1: 2 * 1000 = 2000; 10% item discount = 200; taxable = 1800; 18% tax = 324; total = 2124
    // Item 2: 1 * 500 = 500; 50 fixed discount = 50; taxable = 450; 0% tax = 0; total = 450
    // Subtotal = 2500.00; Item discounts = 250.00; Net = 2250.00
    // Quotation 10% discount = 225.00; Total discount = 475.00; Taxable = 2025.00
    // Pro-rated tax = round(324 * 2025 / 2250) = 291.60; Grand Total = 2316.60
    const res = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Textiles Automation Offer',
        contactId,
        leadId,
        issueDate,
        validUntil,
        discountType: 'PERCENTAGE',
        discountValue: 10,
        items: [
          {
            itemType: 'PRODUCT',
            name: 'Controller Unit',
            quantity: 2,
            unit: 'pcs',
            unitPrice: 1000,
            discountType: 'PERCENTAGE',
            discountValue: 10,
            taxRate: 18,
          },
          {
            itemType: 'SERVICE',
            name: 'Installation',
            quantity: 1,
            unit: 'job',
            unitPrice: 500,
            discountType: 'FIXED',
            discountValue: 50,
            taxRate: 0,
          },
        ],
      });

    assert.equal(res.status, 201);
    const q = res.body.data.quotation;
    quotationId = q.id;
    assert.equal(q.status, 'DRAFT');
    assert.equal(q.quotationNumber, 'QUO-2026-0001');
    assert.equal(q.subtotal, '2500.00');
    assert.equal(q.discountAmount, '475.00');
    assert.equal(q.taxAmount, '291.60');
    assert.equal(q.grandTotal, '2316.60');
    assert.equal(q.customerEmailSnapshot, 'asha@vermatextiles.in');
    assert.equal(res.body.data.items.length, 2);
    assert.equal(res.body.data.latestVersion.versionNumber, 1);

    // Update CRM contact email later — existing quotation snapshot must remain unchanged!
    await ownerAgent
      .patch(`/api/contacts/${contactId}`)
      .set('x-workspace-id', workspaceId)
      .send({ email: 'newemail@vermatextiles.in' });

    const refetch = await ownerAgent
      .get(`/api/quotations/${quotationId}`)
      .set('x-workspace-id', workspaceId);
    assert.equal(refetch.body.data.quotation.customerEmailSnapshot, 'asha@vermatextiles.in');
  });

  it('generates unique sequential quotation numbers under concurrent requests', async () => {
    const payload = {
      title: 'Concurrent Offer',
      issueDate,
      validUntil,
      items: [{ name: 'Service', quantity: 1, unitPrice: 100 }],
    };

    const responses = await Promise.all([
      ownerAgent.post('/api/quotations').set('x-workspace-id', workspaceId).send(payload),
      ownerAgent.post('/api/quotations').set('x-workspace-id', workspaceId).send(payload),
      ownerAgent.post('/api/quotations').set('x-workspace-id', workspaceId).send(payload),
    ]);

    for (const r of responses) assert.equal(r.status, 201);
    const numbers = responses.map((r) => r.body.data.quotation.quotationNumber).sort();
    assert.deepEqual(numbers, ['QUO-2026-0002', 'QUO-2026-0003', 'QUO-2026-0004']);
  });

  it('blocks cross-workspace CRM links, quotation reads/updates/deletes, activities, and versions', async () => {
    const crossContact = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Cross contact',
        contactId: outsiderContactId,
        issueDate,
        validUntil,
        items: [{ name: 'Item', quantity: 1, unitPrice: 100 }],
      });
    assert.equal(crossContact.status, 400);

    const badAssignee = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Bad assignee',
        assignedTo: outsiderUserId,
        issueDate,
        validUntil,
        items: [{ name: 'Item', quantity: 1, unitPrice: 100 }],
      });
    assert.equal(badAssignee.status, 400);

    assert.equal((await outsiderAgent.get(`/api/quotations/${quotationId}`)).status, 404);
    assert.equal(
      (await outsiderAgent.patch(`/api/quotations/${quotationId}`).send({ title: 'Hack' })).status,
      404
    );
    assert.equal((await outsiderAgent.delete(`/api/quotations/${quotationId}`)).status, 404);
    assert.equal((await outsiderAgent.get(`/api/quotations/${quotationId}/activities`)).status, 404);
    assert.equal((await outsiderAgent.get(`/api/quotations/${quotationId}/versions`)).status, 404);
  });

  it('enforces RBAC and DRAFT-only edit restrictions', async () => {
    // MEMBER cannot assign to OWNER
    const memberAssign = await memberAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspaceId)
      .send({
        title: 'Member assign',
        assignedTo: ownerUserId,
        issueDate,
        validUntil,
        items: [{ name: 'Item', quantity: 1, unitPrice: 100 }],
      });
    assert.equal(memberAssign.status, 403);

    // MEMBER cannot edit OWNER's unassigned quotation
    const memberEdit = await memberAgent
      .patch(`/api/quotations/${quotationId}`)
      .set('x-workspace-id', workspaceId)
      .send({ title: 'Unauthorized' });
    assert.equal(memberEdit.status, 403);

    // MEMBER cannot delete quotation
    const memberDelete = await memberAgent
      .delete(`/api/quotations/${quotationId}`)
      .set('x-workspace-id', workspaceId);
    assert.equal(memberDelete.status, 403);

    // OWNER updates DRAFT quotation and recalculates totals
    const ownerUpdate = await ownerAgent
      .patch(`/api/quotations/${quotationId}`)
      .set('x-workspace-id', workspaceId)
      .send({
        discountType: 'NONE',
        discountValue: 0,
        items: [{ name: 'Updated Unit', quantity: 3, unitPrice: 200, taxRate: 10 }],
      });
    assert.equal(ownerUpdate.status, 200);
    assert.equal(ownerUpdate.body.data.quotation.subtotal, '600.00');
    assert.equal(ownerUpdate.body.data.quotation.taxAmount, '60.00');
    assert.equal(ownerUpdate.body.data.quotation.grandTotal, '660.00');

    // Non-DRAFT quotation (SENT / ACCEPTED) cannot be edited
    await db
      .update(quotations)
      .set({ status: 'SENT' })
      .where(eq(quotations.id, quotationId));

    const editSent = await ownerAgent
      .patch(`/api/quotations/${quotationId}`)
      .set('x-workspace-id', workspaceId)
      .send({ title: 'Edit Sent' });
    assert.equal(editSent.status, 400);
    assert.equal(editSent.body.error.code, 'QUOTATION_NOT_EDITABLE');

    await db
      .update(quotations)
      .set({ status: 'ACCEPTED' })
      .where(eq(quotations.id, quotationId));

    const deleteAccepted = await ownerAgent
      .delete(`/api/quotations/${quotationId}`)
      .set('x-workspace-id', workspaceId);
    assert.equal(deleteAccepted.status, 400);
    assert.equal(deleteAccepted.body.error.code, 'CANNOT_DELETE_QUOTATION');
  });

  it('manages quotation templates and prevents deleting default template', async () => {
    const memberCreateTpl = await memberAgent
      .post('/api/quotation-templates')
      .set('x-workspace-id', workspaceId)
      .send({ name: 'Unauthorized Template' });
    assert.equal(memberCreateTpl.status, 403);

    const createDefault = await ownerAgent
      .post('/api/quotation-templates')
      .set('x-workspace-id', workspaceId)
      .send({
        name: 'Standard GST Template',
        isDefault: true,
        companyName: 'Verma Tech',
        gstin: '24AAAAA0000A1Z5',
      });
    assert.equal(createDefault.status, 201);
    const tplId = createDefault.body.data.template.id;

    const deleteDefault = await ownerAgent
      .delete(`/api/quotation-templates/${tplId}`)
      .set('x-workspace-id', workspaceId);
    assert.equal(deleteDefault.status, 400);
    assert.equal(deleteDefault.body.error.code, 'CANNOT_DELETE_DEFAULT_TEMPLATE');
  });
});
