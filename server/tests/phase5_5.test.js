import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { generateRandomToken, hashToken } from '../src/common/auth/crypto.js';
import { db, pool } from '../src/database/db.js';
import {
  quotationPublicLinks,
  quotations,
  users,
  workspaceInvitations,
  workspaces,
} from '../src/database/schema/index.js';
import { actionToolDefinitions } from '../src/modules/ai/tools/actionTools.js';
import { readOnlyToolDefinitions } from '../src/modules/ai/tools/readOnlyTools.js';
import { processExpiredQuotations } from '../src/modules/quotations/services/quotationExpiryService.js';
import { quotationService } from '../src/modules/quotations/services/quotationService.js';

const runId = `p55_${Date.now().toString(36)}`;
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

describe('Phase 5.5: Quotation Lifecycle, Email, Portal, Negotiation, Revisions & Expiry', () => {
  let ownerAgent;
  let memberAgent;
  let outsiderAgent;
  let ownerUser;
  let workspace;
  let outsiderWorkspaceId;
  let contactId;
  let quoteMainId;
  let quoteRejectId;
  let quoteCancelId;
  let quoteExpireId;

  const issueDate = '2026-12-10';
  const futureValidUntil = '2027-01-31';

  before(async () => {
    ownerAgent = request.agent(app);
    memberAgent = request.agent(app);
    outsiderAgent = request.agent(app);

    const ownerReg = await ownerAgent.post('/api/auth/register').send({
      name: 'P55 Owner',
      email: makeEmail('p55_owner'),
      password: 'StrongPassword#123',
    });
    ownerUser = ownerReg.body.data.user;

    const wsRes = await ownerAgent.post('/api/workspaces').send({
      name: `P55 Workspace ${runId}`,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
    workspace = wsRes.body.data.workspace;

    // Invite MEMBER
    const memberEmail = makeEmail('p55_member');
    await ownerAgent
      .post(`/api/workspaces/${workspace.id}/invitations`)
      .send({ email: memberEmail, role: 'MEMBER' });
    const [inv] = await db
      .select()
      .from(workspaceInvitations)
      .where(eq(workspaceInvitations.workspaceId, workspace.id));
    const rawInviteToken = generateRandomToken(32);
    await db
      .update(workspaceInvitations)
      .set({ tokenHash: hashToken(rawInviteToken) })
      .where(eq(workspaceInvitations.id, inv.id));
    await memberAgent.post('/api/auth/register').send({
      name: 'P55 Member',
      email: memberEmail,
      password: 'StrongPassword#123',
    });
    await memberAgent.post('/api/invitations/accept').send({ token: rawInviteToken });

    // Outsider
    await outsiderAgent.post('/api/auth/register').send({
      name: 'P55 Outsider',
      email: makeEmail('p55_outsider'),
      password: 'StrongPassword#123',
    });
    const outWsRes = await outsiderAgent.post('/api/workspaces').send({
      name: `P55 Outsider WS ${runId}`,
      currency: 'USD',
    });
    outsiderWorkspaceId = outWsRes.body.data.workspace.id;

    const contactRes = await ownerAgent
      .post('/api/contacts')
      .set('x-workspace-id', workspace.id)
      .send({
        firstName: 'Vikram',
        lastName: 'Patel',
        companyName: 'Patel Precision Ltd',
        email: 'vikram@patelprecision.test',
        phone: '+91-9988776655',
        contactType: 'COMPANY',
      });
    contactId = contactRes.body.data.contact.id;

    const createQuote = async (title, validUntil = futureValidUntil, useContact = true) => {
      const res = await ownerAgent
        .post('/api/quotations')
        .set('x-workspace-id', workspace.id)
        .send({
          title,
          contactId: useContact ? contactId : null,
          customerNameSnapshot: useContact ? undefined : 'No Email Customer',
          issueDate,
          validUntil,
          currency: 'INR',
          internalRemarks: 'TOP_SECRET_INTERNAL_COST_MARGIN',
          items: [
            {
              itemType: 'PRODUCT',
              name: 'CNC Spindle Assembly',
              quantity: 2,
              unit: 'pcs',
              unitPrice: 15000,
              discountType: 'NONE',
              discountValue: 0,
              taxRate: 18,
            },
          ],
        });
      assert.equal(res.status, 201);
      return res.body.data.quotation.id;
    };

    quoteMainId = await createQuote('Main Lifecycle Quote');
    quoteRejectId = await createQuote('Reject Test Quote');
    quoteCancelId = await createQuote('Cancel Test Quote');
    quoteExpireId = await createQuote('Expiry Test Quote', '2026-12-12');
  });

  after(async () => {
    if (createdEmails.length > 0) {
      const userRows = await db
        .select({ id: users.id })
        .from(users)
        .where(inArray(users.email, createdEmails));
      const userIds = userRows.map((u) => u.id);
      if (userIds.length > 0) {
        await db.delete(workspaces).where(inArray(workspaces.ownerId, userIds));
        await db.delete(users).where(inArray(users.id, userIds));
      }
    }
    await pool.end();
  });

  it('handles email delivery failures safely without marking quotation as SENT, then sends on success', async () => {
    // Missing email check
    const noEmailIdRes = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspace.id)
      .send({
        title: 'No Email Quote',
        customerNameSnapshot: 'Walk-in Buyer',
        issueDate,
        validUntil: futureValidUntil,
        currency: 'INR',
        items: [
          {
            itemType: 'SERVICE',
            name: 'Consulting',
            quantity: 1,
            unit: 'hr',
            unitPrice: 5000,
            taxRate: 18,
          },
        ],
      });
    const noEmailId = noEmailIdRes.body.data.quotation.id;

    const missingEmailSend = await ownerAgent
      .post(`/api/quotations/${noEmailId}/send`)
      .set('x-workspace-id', workspace.id)
      .send({});
    assert.equal(missingEmailSend.status, 400);
    assert.equal(missingEmailSend.body.error.code, 'MISSING_RECIPIENT_EMAIL');

    // Provider failure must NOT mark SENT
    await assert.rejects(
      () =>
        quotationService.sendQuotation({
          quotationId: quoteMainId,
          actorUser: ownerUser,
          headerWorkspaceId: workspace.id,
          payload: { recipientEmail: 'vikram@patelprecision.test' },
          transportOverride: {
            async sendMail() {
              throw new Error('SMTP connection refused');
            },
          },
        }),
      /SMTP connection refused/
    );
    const checkAfterFail = await ownerAgent
      .get(`/api/quotations/${quoteMainId}`)
      .set('x-workspace-id', workspace.id);
    assert.equal(checkAfterFail.body.data.quotation.status, 'DRAFT');

    // Successful send with mock transport verifying recipient, public link & PDF attachment
    let capturedMail = null;
    const sent = await quotationService.sendQuotation({
      quotationId: quoteMainId,
      actorUser: ownerUser,
      headerWorkspaceId: workspace.id,
      payload: { recipientEmail: 'vikram@patelprecision.test', attachPdf: true },
      transportOverride: {
        async sendMail(opts) {
          capturedMail = opts;
          return { messageId: 'msg-p55-1' };
        },
      },
    });
    assert.equal(sent.quotation.status, 'SENT');
    assert.equal(capturedMail.to, 'vikram@patelprecision.test');
    assert.ok(capturedMail.text.includes(sent.publicLink.publicUrl));
    assert.equal(capturedMail.attachments.length, 1);
    assert.equal(capturedMail.attachments[0].contentType, 'application/pdf');

    // Duplicate send from SENT must fail
    const dupSend = await ownerAgent
      .post(`/api/quotations/${quoteMainId}/send`)
      .set('x-workspace-id', workspace.id)
      .send({});
    assert.equal(dupSend.status, 400);
    assert.equal(dupSend.body.error.code, 'INVALID_QUOTATION_TRANSITION');
  });

  it('tracks public portal views, blocks internal remarks, and enforces token security', async () => {
    const linkRes = await ownerAgent
      .post(`/api/quotations/${quoteMainId}/public-links`)
      .set('x-workspace-id', workspace.id)
      .send({ expiresInDays: 10, revokePrevious: true });
    assert.equal(linkRes.status, 201);
    const token = linkRes.body.data.rawToken;
    const linkId = linkRes.body.data.link.id;

    // Invalid token rejected
    const badRes = await request(app).get(`/api/public/quotations/${'a'.repeat(64)}`);
    assert.equal(badRes.status, 404);

    // Valid token transitions SENT -> VIEWED and hides internalRemarks
    const pubRes = await request(app).get(`/api/public/quotations/${token}`);
    assert.equal(pubRes.status, 200);
    assert.equal(pubRes.body.data.quotation.status, 'VIEWED');
    assert.equal(pubRes.body.data.quotation.internalRemarks, undefined);
    assert.ok(!JSON.stringify(pubRes.body).includes('TOP_SECRET_INTERNAL_COST_MARGIN'));

    // Public PDF works without auth
    const pubPdf = await request(app).get(`/api/public/quotations/${token}/pdf`);
    assert.equal(pubPdf.status, 200);
    assert.equal(pubPdf.headers['content-type'], 'application/pdf');

    // Cross-workspace revoke blocked
    const crossRevoke = await outsiderAgent
      .delete(`/api/quotations/${quoteMainId}/public-links/${linkId}`)
      .set('x-workspace-id', outsiderWorkspaceId);
    assert.equal(crossRevoke.status, 404);
  });

  it('supports negotiation, controlled revisions, invalidates stale links, and handles acceptance', async () => {
    const link1 = await ownerAgent
      .post(`/api/quotations/${quoteMainId}/public-links`)
      .set('x-workspace-id', workspace.id)
      .send({ expiresInDays: 10 });
    const oldToken = link1.body.data.rawToken;

    // Customer submits negotiation
    const negRes = await request(app)
      .post(`/api/public/quotations/${oldToken}/negotiations`)
      .send({
        customerName: 'Vikram Patel',
        requestType: 'PRICE_REDUCTION',
        message: 'Can you offer a 5% discount on 2 units?',
      });
    assert.equal(negRes.status, 201);
    assert.equal(negRes.body.data.status, 'NEGOTIATION');
    const negId = negRes.body.data.negotiation.id;

    // Team resolves negotiation
    const resolveNeg = await ownerAgent
      .patch(`/api/quotations/${quoteMainId}/negotiations/${negId}`)
      .set('x-workspace-id', workspace.id)
      .send({ status: 'RESOLVED', resolutionNote: 'Applied 5% discount in v2' });
    assert.equal(resolveNeg.status, 200);
    assert.equal(resolveNeg.body.data.negotiation.status, 'RESOLVED');

    // Controlled revision -> v2 DRAFT, revokes old link
    const reviseRes = await ownerAgent
      .post(`/api/quotations/${quoteMainId}/revise`)
      .set('x-workspace-id', workspace.id)
      .send({
        changeSummary: 'Applied 5% overall discount',
        discountType: 'PERCENTAGE',
        discountValue: 5,
      });
    assert.equal(reviseRes.status, 200);
    assert.equal(reviseRes.body.data.quotation.currentVersion, 2);
    assert.equal(reviseRes.body.data.quotation.status, 'DRAFT');

    // Old token must NOT be usable
    const staleOpen = await request(app).get(`/api/public/quotations/${oldToken}`);
    assert.equal(staleOpen.status, 410);

    // Send v2
    const sendV2 = await ownerAgent
      .post(`/api/quotations/${quoteMainId}/send`)
      .set('x-workspace-id', workspace.id)
      .send({ attachPdf: false });
    assert.equal(sendV2.status, 200);
    const v2Token = sendV2.body.data.publicLink.publicUrl.split('/').pop();

    // Missing terms acknowledgement rejected
    const noTerms = await request(app)
      .post(`/api/public/quotations/${v2Token}/accept`)
      .send({ customerName: 'Vikram Patel', termsAcknowledged: false });
    assert.equal(noTerms.status, 400);

    // Valid acceptance succeeds
    const acceptRes = await request(app)
      .post(`/api/public/quotations/${v2Token}/accept`)
      .send({
        customerName: 'Vikram Patel',
        termsAcknowledged: true,
        remarks: 'PO-2026-881',
      });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.body.data.status, 'ACCEPTED');

    // Duplicate acceptance rejected
    const dupAccept = await request(app)
      .post(`/api/public/quotations/${v2Token}/accept`)
      .send({ customerName: 'Vikram Patel', termsAcknowledged: true });
    assert.equal(dupAccept.status, 409);

    // Accepted quotation cannot be revised or edited
    const revAccepted = await ownerAgent
      .post(`/api/quotations/${quoteMainId}/revise`)
      .set('x-workspace-id', workspace.id)
      .send({});
    assert.equal(revAccepted.status, 400);
  });

  it('handles customer rejection, cancellation, and timezone-safe expiry', async () => {
    // Reject flow
    const sendRej = await ownerAgent
      .post(`/api/quotations/${quoteRejectId}/send`)
      .set('x-workspace-id', workspace.id)
      .send({ attachPdf: false });
    const rejToken = sendRej.body.data.publicLink.publicUrl.split('/').pop();

    const rejRes = await request(app)
      .post(`/api/public/quotations/${rejToken}/reject`)
      .send({ customerName: 'Vikram Patel', reason: 'Budget postponed' });
    assert.equal(rejRes.status, 200);
    assert.equal(rejRes.body.data.status, 'REJECTED');

    const dupRej = await request(app)
      .post(`/api/public/quotations/${rejToken}/reject`)
      .send({ customerName: 'Vikram Patel' });
    assert.equal(dupRej.status, 409);

    // Cancel flow
    const cancelRes = await ownerAgent
      .post(`/api/quotations/${quoteCancelId}/cancel`)
      .set('x-workspace-id', workspace.id)
      .send({ reason: 'Customer merged' });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.data.quotation.status, 'CANCELLED');

    const sendCancelled = await ownerAgent
      .post(`/api/quotations/${quoteCancelId}/send`)
      .set('x-workspace-id', workspace.id)
      .send({});
    assert.equal(sendCancelled.status, 400);

    // Expiry job flow (mark quoteExpireId as SENT directly, then run processExpiredQuotations)
    await db
      .update(quotations)
      .set({ status: 'SENT', sentAt: new Date() })
      .where(eq(quotations.id, quoteExpireId));

    const expiredCount = await processExpiredQuotations(new Date('2026-12-17T06:00:00Z'));
    assert.ok(expiredCount >= 1);

    // Second run does not double-expire
    const secondCount = await processExpiredQuotations(new Date('2026-12-17T06:01:00Z'));
    assert.equal(secondCount, 0);

    const expiredCheck = await ownerAgent
      .get(`/api/quotations/${quoteExpireId}`)
      .set('x-workspace-id', workspace.id);
    assert.equal(expiredCheck.body.data.quotation.status, 'EXPIRED');
  });

  it('enforces RBAC on lifecycle actions and supports Phase 5.5 AI Copilot tools', async () => {
    // MEMBER lacks quotations.send & quotations.cancel
    const memberSend = await memberAgent
      .post(`/api/quotations/${quoteCancelId}/send`)
      .set('x-workspace-id', workspace.id)
      .send({});
    assert.equal(memberSend.status, 403);

    const ctx = { workspace, user: ownerUser, role: 'OWNER' };
    const detailsTool = readOnlyToolDefinitions.find((t) => t.name === 'get_quotation_details');
    const lifecycleTool = readOnlyToolDefinitions.find((t) => t.name === 'get_quotation_lifecycle');
    const negsTool = readOnlyToolDefinitions.find((t) => t.name === 'get_quotation_negotiations');
    const sendTool = actionToolDefinitions.find((t) => t.name === 'send_quotation');
    const reviseTool = actionToolDefinitions.find((t) => t.name === 'revise_quotation');

    assert.ok(detailsTool && lifecycleTool && negsTool && sendTool && reviseTool);

    const det = await detailsTool.execute({ quotationId: quoteMainId }, ctx);
    assert.equal(det.quotation.id, quoteMainId);

    const lc = await lifecycleTool.execute({ quotationId: quoteMainId }, ctx);
    assert.equal(lc.status, 'ACCEPTED');
    assert.ok(lc.acceptance);

    const negs = await negsTool.execute({ quotationId: quoteMainId }, ctx);
    assert.equal(negs.negotiations.length, 1);

    // Revoke expired link test
    const expiredLinkToken = generateRandomToken(32);
    await db.insert(quotationPublicLinks).values({
      workspaceId: workspace.id,
      quotationId: quoteExpireId,
      quotationVersion: 1,
      tokenHash: hashToken(expiredLinkToken),
      expiresAt: new Date(Date.now() - 10000),
      createdBy: ownerUser.id,
    });
    const expLinkRes = await request(app).get(`/api/public/quotations/${expiredLinkToken}`);
    assert.equal(expLinkRes.status, 410);
    assert.equal(expLinkRes.body.error.code, 'PUBLIC_LINK_EXPIRED');
  });

  it('provisions 5 built-in templates, enforces protection, supports duplicate/preview PDF, and records email logs', async () => {
    const listTpl = await ownerAgent
      .get('/api/quotation-templates')
      .set('x-workspace-id', workspace.id);
    assert.equal(listTpl.status, 200);
    const templates = listTpl.body.data.templates;
    const layoutKeys = new Set(templates.map((t) => t.layoutKey));
    assert.ok(layoutKeys.has('classic'));
    assert.ok(layoutKeys.has('modern_minimal'));
    assert.ok(layoutKeys.has('corporate'));
    assert.ok(layoutKeys.has('industrial'));
    assert.ok(layoutKeys.has('elegant'));

    const industrial = templates.find((t) => t.layoutKey === 'industrial');
    assert.equal(industrial.isBuiltIn, true);

    // Built-in template cannot be deleted
    const delBuiltIn = await ownerAgent
      .delete(`/api/quotation-templates/${industrial.id}`)
      .set('x-workspace-id', workspace.id);
    assert.equal(delBuiltIn.status, 400);
    assert.equal(delBuiltIn.body.error.code, 'CANNOT_DELETE_BUILT_IN_TEMPLATE');

    // Duplicate & customize
    const dupRes = await ownerAgent
      .post(`/api/quotation-templates/${industrial.id}/duplicate`)
      .set('x-workspace-id', workspace.id);
    assert.equal(dupRes.status, 201);
    const customTplId = dupRes.body.data.template.id;
    assert.equal(dupRes.body.data.template.isBuiltIn, false);

    // Invalid layoutConfig rejected
    const badCfg = await ownerAgent
      .patch(`/api/quotation-templates/${customTplId}`)
      .set('x-workspace-id', workspace.id)
      .send({ layoutConfig: { headerStyle: 'INVALID_STYLE' } });
    assert.equal(badCfg.status, 400);

    // Preview PDF returns real application/pdf bytes
    const prevPdf = await ownerAgent
      .post(`/api/quotation-templates/${industrial.id}/preview-pdf`)
      .set('x-workspace-id', workspace.id)
      .send({ quotationId: quoteMainId });
    assert.equal(prevPdf.status, 200);
    assert.equal(prevPdf.headers['content-type'], 'application/pdf');
    assert.equal(prevPdf.body.subarray(0, 5).toString('utf8'), '%PDF-');

    // Create quotation with explicit templateId
    const qWithTpl = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspace.id)
      .send({
        title: 'Industrial Template Quote',
        contactId,
        templateId: industrial.id,
        issueDate,
        validUntil: futureValidUntil,
        currency: 'INR',
        items: [
          {
            itemType: 'PRODUCT',
            name: 'Hydraulic Manifold',
            quantity: 1,
            unit: 'unit',
            unitPrice: 10000,
            taxRate: 18,
          },
        ],
      });
    assert.equal(qWithTpl.status, 201);
    assert.equal(qWithTpl.body.data.quotation.templateId, industrial.id);

    // Email logs recorded in lifecycle summary
    const lcRes = await ownerAgent
      .get(`/api/quotations/${quoteMainId}/lifecycle`)
      .set('x-workspace-id', workspace.id);
    assert.equal(lcRes.status, 200);
    assert.ok(lcRes.body.data.emailLogs.length >= 1);

    // AI template & lifecycle read tools
    const ctx = { workspace, user: ownerUser, role: 'OWNER' };
    const listTplTool = readOnlyToolDefinitions.find((t) => t.name === 'list_quotation_templates');
    const pendingTool = readOnlyToolDefinitions.find((t) => t.name === 'list_pending_quotation_responses');
    const expiredTool = readOnlyToolDefinitions.find((t) => t.name === 'list_expired_quotations');
    const changeTplTool = actionToolDefinitions.find((t) => t.name === 'change_quotation_template');

    assert.ok(listTplTool && pendingTool && expiredTool && changeTplTool);

    const tplListOut = await listTplTool.execute({}, ctx);
    assert.ok(tplListOut.templates.length >= 5);

    const expOut = await expiredTool.execute({}, ctx);
    assert.ok(expOut.quotations.some((q) => q.id === quoteExpireId));

    const prepTpl = await changeTplTool.prepare(
      { quotationId: qWithTpl.body.data.quotation.id, templateId: customTplId },
      ctx
    );
    await changeTplTool.execute(prepTpl.payload, ctx);

    // Custom non-default template can be deleted
    const delCustom = await ownerAgent
      .delete(`/api/quotation-templates/${customTplId}`)
      .set('x-workspace-id', workspace.id);
    assert.equal(delCustom.status, 200);
  });
});
