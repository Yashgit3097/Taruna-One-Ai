import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { generateRandomToken, hashToken } from '../src/common/auth/crypto.js';
import { db, pool } from '../src/database/db.js';
import {
  aiPendingActions,
  quotations,
  users,
  workspaceInvitations,
  workspaces,
} from '../src/database/schema/index.js';
import { aiConversationRepository } from '../src/modules/ai/repositories/aiConversationRepository.js';
import { createAIOrchestrationService } from '../src/modules/ai/services/aiOrchestrationService.js';

const runId = `p53_${Date.now().toString(36)}`;
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

describe('Phase 5.3: AI-Powered Conversational Quotation Creation', () => {
  let ownerAgent;
  let memberAgent;
  let outsiderAgent;
  let ownerUser;
  let workspace;
  let outsiderWorkspaceId;
  let contactId;
  let leadId;
  let outsiderContactId;
  let conversationId;

  before(async () => {
    ownerAgent = request.agent(app);
    memberAgent = request.agent(app);
    outsiderAgent = request.agent(app);

    const ownerReg = await ownerAgent.post('/api/auth/register').send({
      name: 'P53 Owner',
      email: makeEmail('p53_owner'),
      password: 'StrongPassword#123',
    });
    ownerUser = ownerReg.body.data.user;

    const wsRes = await ownerAgent.post('/api/workspaces').send({
      name: `P53 Workspace ${runId}`,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
    workspace = wsRes.body.data.workspace;

    const memberEmail = makeEmail('p53_member');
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
      name: 'P53 Member',
      email: memberEmail,
      password: 'StrongPassword#123',
    });
    await memberAgent.post('/api/invitations/accept').send({ token: rawToken });

    await outsiderAgent.post('/api/auth/register').send({
      name: 'P53 Outsider',
      email: makeEmail('p53_outsider'),
      password: 'StrongPassword#123',
    });
    const outWs = await outsiderAgent.post('/api/workspaces').send({ name: `Out WS ${runId}` });
    outsiderWorkspaceId = outWs.body.data.workspace.id;

    const outC = await outsiderAgent
      .post('/api/contacts')
      .set('x-workspace-id', outsiderWorkspaceId)
      .send({ firstName: 'OutsiderContact' });
    outsiderContactId = outC.body.data.contact.id;

    const cRes = await ownerAgent
      .post('/api/contacts')
      .set('x-workspace-id', workspace.id)
      .send({
        firstName: 'ABC',
        lastName: 'Manufacturing',
        companyName: 'ABC Manufacturing',
        email: 'sales@abcmfg.in',
        phone: '+91 98250 11223',
      });
    contactId = cRes.body.data.contact.id;

    const lRes = await ownerAgent
      .post('/api/leads')
      .set('x-workspace-id', workspace.id)
      .send({ title: 'ABC Machinery Deal', contactId, estimatedValue: 250000 });
    leadId = lRes.body.data.lead.id;

    const convRes = await ownerAgent
      .post('/api/ai/conversations')
      .set('x-workspace-id', workspace.id)
      .send({ title: 'Quotation Copilot' });
    conversationId = convRes.body.data.conversation.id;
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

  it('guides quotation creation, supersedes stale drafts on edit, and creates quotation only on confirmation', async () => {
    const conv = await aiConversationRepository.findOwned({
      conversationId,
      workspaceId: workspace.id,
      userId: ownerUser.id,
    });

    // Turn 1: AI searches contact and defaults, asks for items
    let t1Step = 0;
    const turn1Provider = {
      name: 'gemini',
      model: 'gemini-3.5-flash-lite',
      async generate() {
        t1Step += 1;
        if (t1Step === 1) {
          return {
            text: '',
            functionCalls: [
              { name: 'search_contacts', args: { query: 'ABC Manufacturing' } },
              { name: 'get_quotation_creation_defaults', args: {} },
            ],
            candidateContent: { role: 'model', parts: [{ text: 'lookup' }] },
            usage: { inputTokens: 100, outputTokens: 20, totalTokens: 120 },
          };
        }
        return {
          text: 'I found ABC Manufacturing. What products or services should I include?',
          functionCalls: [],
          usage: { inputTokens: 120, outputTokens: 15, totalTokens: 135 },
        };
      },
    };

    const t1Res = await createAIOrchestrationService(turn1Provider).processUserMessage({
      conversation: conv,
      workspace,
      user: ownerUser,
      role: 'OWNER',
      content: 'Create a quotation for ABC Manufacturing.',
    });
    assert.ok(t1Res.assistantMessage.content.includes('ABC Manufacturing'));

    // Turn 2: AI prepares draft quotation (10 * 2500 = 25000, 5% discount = 1250, taxable = 23750, 18% tax = 4275, total = 28025)
    let t2Step = 0;
    const turn2Provider = {
      name: 'gemini',
      model: 'gemini-3.5-flash-lite',
      async generate() {
        t2Step += 1;
        if (t2Step === 1) {
          return {
            text: '',
            functionCalls: [
              {
                name: 'create_quotation',
                args: {
                  title: 'ABC Machine Components Offer',
                  contactId,
                  leadId,
                  issueDate: '2026-12-16',
                  validUntil: '2026-12-31',
                  currency: 'INR',
                  discountType: 'PERCENTAGE',
                  discountValue: 5,
                  items: [
                    {
                      itemType: 'PRODUCT',
                      name: 'Machine Components',
                      quantity: 10,
                      unit: 'pcs',
                      unitPrice: 2500,
                      taxRate: 18,
                    },
                  ],
                  notes: 'Delivery within 7 days after confirmation.',
                },
              },
            ],
            candidateContent: { role: 'model', parts: [{ text: 'prepare' }] },
            usage: { inputTokens: 150, outputTokens: 40, totalTokens: 190 },
          };
        }
        return {
          text: 'Your quotation draft is ready. Please review and confirm below.',
          functionCalls: [],
          usage: { inputTokens: 160, outputTokens: 20, totalTokens: 180 },
        };
      },
    };

    const t2Res = await createAIOrchestrationService(turn2Provider).processUserMessage({
      conversation: conv,
      workspace,
      user: ownerUser,
      role: 'OWNER',
      content: '10 machine components at 2500 each, 18% tax, 5% discount, valid 15 days.',
    });
    assert.equal(t2Res.pendingActions.length, 1);
    const firstActionId = t2Res.pendingActions[0].id;
    assert.equal(
      t2Res.pendingActions[0].previewData.quotationPreview.totals.grandTotal,
      '28025.00'
    );

    // Still 0 quotations in DB before confirmation
    assert.equal(
      (await db.select().from(quotations).where(eq(quotations.workspaceId, workspace.id))).length,
      0
    );

    // Turn 3: User updates quantity to 15 -> supersedes firstActionId!
    let t3Step = 0;
    const turn3Provider = {
      name: 'gemini',
      model: 'gemini-3.5-flash-lite',
      async generate() {
        t3Step += 1;
        if (t3Step === 1) {
          return {
            text: '',
            functionCalls: [
              {
                name: 'create_quotation',
                args: {
                  title: 'ABC Machine Components Offer',
                  contactId,
                  leadId,
                  issueDate: '2026-12-16',
                  validUntil: '2026-12-31',
                  currency: 'INR',
                  discountType: 'PERCENTAGE',
                  discountValue: 5,
                  items: [
                    {
                      itemType: 'PRODUCT',
                      name: 'Machine Components',
                      quantity: 15,
                      unit: 'pcs',
                      unitPrice: 2500,
                      taxRate: 18,
                    },
                  ],
                  notes: 'Delivery within 7 days after confirmation.',
                },
              },
            ],
            candidateContent: { role: 'model', parts: [{ text: 'update_draft' }] },
            usage: { inputTokens: 150, outputTokens: 40, totalTokens: 190 },
          };
        }
        return {
          text: 'Updated the quotation draft to 15 units. Please confirm below.',
          functionCalls: [],
          usage: { inputTokens: 160, outputTokens: 20, totalTokens: 180 },
        };
      },
    };

    const t3Res = await createAIOrchestrationService(turn3Provider).processUserMessage({
      conversation: conv,
      workspace,
      user: ownerUser,
      role: 'OWNER',
      content: 'Change the machine component quantity to 15.',
    });
    assert.equal(t3Res.pendingActions.length, 1);
    const secondActionId = t3Res.pendingActions[0].id;
    assert.equal(
      t3Res.pendingActions[0].previewData.quotationPreview.totals.grandTotal,
      '42037.50'
    );

    // Stale firstActionId was superseded (CANCELLED) and cannot be confirmed
    const confirmStale = await ownerAgent
      .post(`/api/ai/actions/${firstActionId}/confirm`)
      .set('x-workspace-id', workspace.id);
    assert.equal(confirmStale.status, 400);
    assert.equal(confirmStale.body.error.code, 'ACTION_CANCELLED');

    // Another user cannot confirm OWNER's pending quotation
    const memberConfirm = await memberAgent
      .post(`/api/ai/actions/${secondActionId}/confirm`)
      .set('x-workspace-id', workspace.id);
    assert.equal(memberConfirm.status, 404);

    // Confirm valid updated action
    const confirmOk = await ownerAgent
      .post(`/api/ai/actions/${secondActionId}/confirm`)
      .set('x-workspace-id', workspace.id);
    assert.equal(confirmOk.status, 200);
    assert.equal(confirmOk.body.data.action.status, 'EXECUTED');
    assert.equal(confirmOk.body.data.action.resultData.entityType, 'QUOTATION');
    assert.equal(confirmOk.body.data.action.resultData.quotationNumber, 'QUO-2026-0001');

    // Verify 1 quotation created with exact backend totals
    const createdRows = await db
      .select()
      .from(quotations)
      .where(eq(quotations.workspaceId, workspace.id));
    assert.equal(createdRows.length, 1);
    assert.equal(createdRows[0].grandTotal, '42037.50');

    // Duplicate confirmation rejected
    const repeat = await ownerAgent
      .post(`/api/ai/actions/${secondActionId}/confirm`)
      .set('x-workspace-id', workspace.id);
    assert.equal(repeat.status, 409);
  });

  it('rejects cross-workspace customer references in AI quotation preview', async () => {
    const conv = await aiConversationRepository.findOwned({
      conversationId,
      workspaceId: workspace.id,
      userId: ownerUser.id,
    });

    let step = 0;
    const crossProvider = {
      name: 'gemini',
      model: 'gemini-3.5-flash-lite',
      async generate() {
        step += 1;
        if (step === 1) {
          return {
            text: '',
            functionCalls: [
              {
                name: 'create_quotation',
                args: {
                  title: 'Cross Workspace Attempt',
                  contactId: outsiderContactId,
                  issueDate: '2026-12-16',
                  validUntil: '2026-12-31',
                  currency: 'INR',
                  items: [{ name: 'Item', quantity: 1, unitPrice: 100 }],
                },
              },
            ],
            candidateContent: { role: 'model', parts: [{ text: 'cross' }] },
            usage: null,
          };
        }
        return {
          text: 'Could not find that contact in this workspace.',
          functionCalls: [],
          usage: null,
        };
      },
    };

    const res = await createAIOrchestrationService(crossProvider).processUserMessage({
      conversation: conv,
      workspace,
      user: ownerUser,
      role: 'OWNER',
      content: 'Create quote for outsider contact',
    });
    assert.equal(res.pendingActions.length, 0);
  });
});
