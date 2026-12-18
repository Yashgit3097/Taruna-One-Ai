import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { generateRandomToken, hashToken } from '../src/common/auth/crypto.js';
import { db, pool } from '../src/database/db.js';
import {
  communicationChannels,
  communicationMessages,
  contacts,
  conversations,
  users,
  workspaceInvitations,
  workspaces,
} from '../src/database/schema/index.js';
import { channelService } from '../src/modules/communications/services/channelService.js';
import { conversationAiService } from '../src/modules/communications/services/conversationAiService.js';
import { conversationService } from '../src/modules/communications/services/conversationService.js';

const runId = `p60_${Date.now().toString(36)}`;
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

function signSha256(secret, payload) {
  const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return `sha256=${crypto.createHmac('sha256', secret).update(raw).digest('hex')}`;
}

describe('Phase 6.0: Unified Customer Communication Hub & AI Conversation Intelligence', () => {
  let ownerAgent;
  let memberAgent;
  let outsiderAgent;
  let ownerUser;
  let memberUser;
  let workspace;
  let outsiderWorkspaceId;
  let emailChannel;
  let whatsappChannel;
  let testContact;
  let emailConversationId;
  let whatsappConversationId;

  const emailWebhookSecret = 'email_wh_sec_test_123';
  const waAppSecret = 'wa_app_sec_test_456';
  const waVerifyToken = 'wa_verify_token_789';

  before(async () => {
    ownerAgent = request.agent(app);
    memberAgent = request.agent(app);
    outsiderAgent = request.agent(app);

    const ownerReg = await ownerAgent.post('/api/auth/register').send({
      name: 'P60 Owner',
      email: makeEmail('owner'),
      password: 'Password123!',
    });
    assert.equal(ownerReg.status, 201);
    ownerUser = ownerReg.body.data.user;

    const wsRes = await ownerAgent.post('/api/workspaces').send({
      name: `P60 Comm WS ${runId}`,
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
    const rawToken = generateRandomToken();
    await db
      .update(workspaceInvitations)
      .set({ tokenHash: hashToken(rawToken) })
      .where(eq(workspaceInvitations.id, inv.id));

    const memReg = await memberAgent.post('/api/auth/register').send({
      name: 'P60 Member',
      email: memberEmail,
      password: 'Password123!',
    });
    assert.equal(memReg.status, 201);
    memberUser = memReg.body.data.user;

    const acceptRes = await memberAgent.post('/api/invitations/accept').send({ token: rawToken });
    assert.equal(acceptRes.status, 200);

    // Outsider workspace
    const outReg = await outsiderAgent.post('/api/auth/register').send({
      name: 'P60 Outsider',
      email: makeEmail('outsider'),
      password: 'Password123!',
    });
    assert.equal(outReg.status, 201);
    const outWs = await outsiderAgent
      .post('/api/workspaces')
      .send({ name: `P60 Outsider WS ${runId}`, currency: 'USD', timezone: 'UTC' });
    assert.equal(outWs.status, 201);
    outsiderWorkspaceId = outWs.body.data.workspace.id;

    // Seed an existing CRM contact
    const [contact] = await db
      .insert(contacts)
      .values({
        workspaceId: workspace.id,
        firstName: 'Aarav',
        lastName: 'Mehta',
        companyName: 'Mehta Precision Ltd',
        email: `aarav.${runId}@customer.test`,
        phone: '+919876543210',
        createdBy: ownerUser.id,
      })
      .returning();
    testContact = contact;
  });

  after(async () => {
    try {
      const createdUsers = await db
        .select({ id: users.id })
        .from(users)
        .where(inArray(users.email, createdEmails));
      const userIds = createdUsers.map((u) => u.id);
      if (workspace?.id) {
        await db.delete(workspaces).where(eq(workspaces.id, workspace.id));
      }
      if (outsiderWorkspaceId) {
        await db.delete(workspaces).where(eq(workspaces.id, outsiderWorkspaceId));
      }
      if (userIds.length > 0) {
        await db.delete(users).where(inArray(users.id, userIds));
      }
    } finally {
      await pool.end();
    }
  });

  it('creates Email and WhatsApp channels with encrypted secrets omitted from API responses and enforces RBAC', async () => {
    // MEMBER cannot create channels
    const memberAttempt = await memberAgent
      .post('/api/communications/channels')
      .set('X-Workspace-Id', workspace.id)
      .send({
        channelType: 'EMAIL',
        provider: 'SMTP_WEBHOOK',
        displayName: 'Unauthorized Email',
        connectionConfig: { smtpHost: 'smtp.example.com', smtpPort: 587, fromEmail: 'a@b.com' },
        secrets: { smtpPass: 'supersecret' },
      });
    assert.equal(memberAttempt.status, 403);

    // OWNER creates Email channel
    const emailRes = await ownerAgent
      .post('/api/communications/channels')
      .set('X-Workspace-Id', workspace.id)
      .send({
        channelType: 'EMAIL',
        provider: 'SMTP_WEBHOOK',
        displayName: 'Primary Support Email',
        connectionConfig: {
          smtpHost: 'smtp.example.com',
          smtpPort: 587,
          smtpUser: 'support@example.com',
          fromEmail: 'support@example.com',
        },
        secrets: {
          smtpPass: 'raw_smtp_password_999',
          webhookSecret: emailWebhookSecret,
        },
      });
    assert.equal(emailRes.status, 201);
    emailChannel = emailRes.body.data.channel;
    assert.equal(emailChannel.hasConfiguredSecrets, true);
    assert.equal(JSON.stringify(emailChannel).includes('raw_smtp_password_999'), false);
    assert.equal(JSON.stringify(emailChannel).includes(emailWebhookSecret), false);

    // OWNER creates WhatsApp channel
    const waRes = await ownerAgent
      .post('/api/communications/channels')
      .set('X-Workspace-Id', workspace.id)
      .send({
        channelType: 'WHATSAPP',
        provider: 'META_WHATSAPP_CLOUD',
        displayName: 'Official WhatsApp Cloud',
        connectionConfig: {
          phoneNumberId: '100200300400',
          businessAccountId: '99887766',
          verifyToken: waVerifyToken,
        },
        secrets: {
          accessToken: 'EAAB_MOCK_TOKEN_SECRET',
          appSecret: waAppSecret,
        },
      });
    assert.equal(waRes.status, 201);
    whatsappChannel = waRes.body.data.channel;
    assert.equal(whatsappChannel.hasConfiguredSecrets, true);
    assert.equal(JSON.stringify(whatsappChannel).includes('EAAB_MOCK_TOKEN_SECRET'), false);

    // Test connection with mocked transport/fetch
    const emailTest = await channelService.testConnection({
      workspaceId: workspace.id,
      channelId: emailChannel.id,
      transportOverride: { verify: async () => true },
    });
    assert.equal(emailTest.connectionStatus, 'CONNECTED');

    const waTest = await channelService.testConnection({
      workspaceId: workspace.id,
      channelId: whatsappChannel.id,
      fetchOverride: async () => ({
        ok: true,
        json: async () => ({ verified_name: 'Taruna Test Business' }),
      }),
    });
    assert.equal(waTest.connectionStatus, 'CONNECTED');
  });

  it('rejects unsafe attachment MIME types and handles outbound send failures and successes', async () => {
    // Unsafe attachment MIME rejected by service
    await assert.rejects(
      () =>
        conversationService.startOrSendMessage({
          workspaceId: workspace.id,
          actorUser: ownerUser,
          channelType: 'EMAIL',
          to: testContact.email,
          subject: 'Quote',
          body: 'See attached',
          attachments: [
            { fileName: 'malware.exe', mimeType: 'application/x-msdownload', fileSize: 1024 },
          ],
        }),
      /Unsupported attachment type/
    );

    // In test env without transportOverride, outbound email truthfully marks FAILED
    const failRes = await ownerAgent
      .post('/api/communications/conversations')
      .set('X-Workspace-Id', workspace.id)
      .send({
        channelType: 'EMAIL',
        to: testContact.email,
        subject: 'Initial Proposal',
        body: 'Hello Aarav, please find our proposal details.',
      });
    assert.equal(failRes.status, 201);
    emailConversationId = failRes.body.data.conversation.id;
    assert.equal(failRes.body.data.conversation.contactId, testContact.id);
    assert.equal(failRes.body.data.message.deliveryStatus, 'FAILED');

    // With transportOverride, outbound email succeeds and records SENT
    const successRes = await conversationService.startOrSendMessage({
      workspaceId: workspace.id,
      conversationId: emailConversationId,
      actorUser: ownerUser,
      channelType: 'EMAIL',
      to: testContact.email,
      subject: 'Re: Initial Proposal',
      body: 'Resending with updated pricing.',
      transportOverride: {
        sendMail: async () => ({ messageId: `<msg-${runId}@mail.test>` }),
      },
    });
    assert.equal(successRes.message.deliveryStatus, 'SUBMITTED');
    assert.equal(successRes.message.providerMessageId, `<msg-${runId}@mail.test>`);

    // Outbound WhatsApp with mocked Meta Graph API
    const waSend = await conversationService.startOrSendMessage({
      workspaceId: workspace.id,
      actorUser: memberUser,
      channelType: 'WHATSAPP',
      to: testContact.phone,
      body: 'Hi Aarav, quick follow-up on your inquiry.',
      fetchOverride: async () => ({
        ok: true,
        json: async () => ({ messages: [{ id: `wamid.out.${runId}` }] }),
      }),
    });
    whatsappConversationId = waSend.conversation.id;
    assert.equal(waSend.conversation.contactId, testContact.id);
    assert.equal(waSend.message.deliveryStatus, 'SUBMITTED');
    assert.equal(waSend.message.providerMessageId, `wamid.out.${runId}`);
  });

  it('verifies webhook HMAC signatures, deduplicates inbound messages, matches existing contacts, and updates delivery status', async () => {
    // WhatsApp GET challenge verification
    const verifyFail = await request(app)
      .get(`/api/webhooks/communications/whatsapp/${whatsappChannel.id}`)
      .query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'wrong', 'hub.challenge': '12345' });
    assert.equal(verifyFail.status, 403);

    const verifyOk = await request(app)
      .get(`/api/webhooks/communications/whatsapp/${whatsappChannel.id}`)
      .query({
        'hub.mode': 'subscribe',
        'hub.verify_token': waVerifyToken,
        'hub.challenge': '98765',
      });
    assert.equal(verifyOk.status, 200);
    assert.equal(verifyOk.text, '98765');

    // WhatsApp POST webhook with invalid signature -> 401
    const waPayload = {
      entry: [
        {
          changes: [
            {
              value: {
                contacts: [{ profile: { name: 'Aarav Mehta' } }],
                messages: [
                  {
                    id: `wamid.in.${runId}`,
                    from: '919876543210',
                    type: 'text',
                    text: { body: 'Yes, please send 50 units pricing by Friday.' },
                  },
                ],
                statuses: [
                  {
                    id: `wamid.out.${runId}`,
                    status: 'read',
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const invalidSigRes = await request(app)
      .post(`/api/webhooks/communications/whatsapp/${whatsappChannel.id}`)
      .set('X-Hub-Signature-256', 'sha256=invalid')
      .send(waPayload);
    assert.equal(invalidSigRes.status, 401);

    // Valid signature
    const validSig = signSha256(waAppSecret, waPayload);
    const validWaRes = await request(app)
      .post(`/api/webhooks/communications/whatsapp/${whatsappChannel.id}`)
      .set('X-Hub-Signature-256', validSig)
      .send(waPayload);
    assert.equal(validWaRes.status, 200);

    // Re-send same webhook -> deduplicated (still only 1 inbound message with that providerMessageId)
    const dupWaRes = await request(app)
      .post(`/api/webhooks/communications/whatsapp/${whatsappChannel.id}`)
      .set('X-Hub-Signature-256', validSig)
      .send(waPayload);
    assert.equal(dupWaRes.status, 200);

    const msgsWithId = await db
      .select()
      .from(communicationMessages)
      .where(eq(communicationMessages.providerMessageId, `wamid.in.${runId}`));
    assert.equal(msgsWithId.length, 1);

    // Delivery status updated to READ
    const [outWaMsg] = await db
      .select()
      .from(communicationMessages)
      .where(eq(communicationMessages.providerMessageId, `wamid.out.${runId}`));
    assert.equal(outWaMsg.deliveryStatus, 'READ');

    // Contact was NOT duplicated
    const matchingContacts = await db
      .select()
      .from(contacts)
      .where(eq(contacts.workspaceId, workspace.id));
    assert.equal(matchingContacts.length, 1);

    // Inbound Email webhook with x-webhook-secret
    const emailWebhookPayload = {
      fromEmail: testContact.email,
      fromName: 'Aarav Mehta',
      subject: 'Re: Initial Proposal',
      body: 'Can you include 18% GST and 30-day payment terms?',
      messageId: `email.in.${runId}`,
    };
    const emailInRes = await request(app)
      .post(`/api/webhooks/communications/email/${emailChannel.id}`)
      .set('x-webhook-secret', emailWebhookSecret)
      .send(emailWebhookPayload);
    assert.equal(emailInRes.status, 200);
    assert.equal(Boolean(emailInRes.body.data.deduplicated), false);
    assert.equal(emailInRes.body.data.message.providerMessageId, `email.in.${runId}`);
  });

  it('supports internal notes separation, assignment, status updates, templates CRUD, AI prompt-injection protection, and workspace isolation', async () => {
    // Internal note
    const noteRes = await memberAgent
      .post(`/api/communications/conversations/${emailConversationId}/notes`)
      .set('X-Workspace-Id', workspace.id)
      .send({ body: 'Internal: check discount margin with manager before replying.' });
    assert.equal(noteRes.status, 201);
    assert.equal(noteRes.body.data.message.direction, 'INTERNAL_NOTE');

    // Assign & close/reopen
    const assignRes = await ownerAgent
      .post(`/api/communications/conversations/${emailConversationId}/assign`)
      .set('X-Workspace-Id', workspace.id)
      .send({ assignedUserId: memberUser.id });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.body.data.conversation.assignedUserId, memberUser.id);

    const closeRes = await memberAgent
      .patch(`/api/communications/conversations/${emailConversationId}`)
      .set('X-Workspace-Id', workspace.id)
      .send({ status: 'CLOSED' });
    assert.equal(closeRes.status, 200);
    assert.equal(closeRes.body.data.conversation.status, 'CLOSED');

    // Templates CRUD
    const tplRes = await ownerAgent
      .post('/api/communications/templates')
      .set('X-Workspace-Id', workspace.id)
      .send({
        name: 'Follow-up Check-in',
        channelType: 'EMAIL',
        subject: 'Checking in on your proposal',
        body: 'Hi {{name}}, let us know if you have any questions.',
        variables: ['name'],
      });
    assert.equal(tplRes.status, 201);
    const templateId = tplRes.body.data.template.id;

    const listTpls = await memberAgent
      .get('/api/communications/templates')
      .set('X-Workspace-Id', workspace.id);
    assert.equal(listTpls.status, 200);
    assert.equal(listTpls.body.data.templates.length >= 1, true);

    const delTpl = await ownerAgent
      .delete(`/api/communications/templates/${templateId}`)
      .set('X-Workspace-Id', workspace.id);
    assert.equal(delTpl.status, 200);

    // AI intelligence with mocked providerOverride & prompt-injection check
    const mockProvider = {
      generate: async ({ systemInstruction, contents }) => {
        // Verify prompt injection guard is present and customer text is marked untrusted
        assert.equal(systemInstruction.includes('SECURITY RULE'), true);
        assert.equal(JSON.stringify(contents).includes('UNTRUSTED TRANSCRIPT'), true);
        return {
          text: JSON.stringify({
            summary: 'Customer requested 50 units pricing and 30-day payment terms with 18% GST.',
            keyPoints: ['50 units pricing requested', '30-day payment terms'],
            sentiment: 'POSITIVE',
            requirements: ['50 units', '18% GST', '30-day payment terms'],
            budgetSignals: 'Volume order',
            timelineSignals: 'By Friday',
            suggestedNextStep: 'Send revised quotation',
            subject: 'Re: Initial Proposal',
            draft: 'Hi Aarav, we can certainly accommodate 30-day payment terms.',
          }),
        };
      },
    };

    const summary = await conversationAiService.summarizeConversation({
      workspaceId: workspace.id,
      conversationId: whatsappConversationId,
      providerOverride: mockProvider,
    });
    assert.equal(summary.source, 'gemini');
    assert.equal(summary.summary.includes('50 units'), true);

    const extracted = await conversationAiService.extractRequirements({
      workspaceId: workspace.id,
      conversationId: emailConversationId,
      providerOverride: mockProvider,
    });
    assert.equal(extracted.requiresApproval, true);
    assert.equal(extracted.proposal.requirements.includes('18% GST'), true);

    const draft = await conversationAiService.draftReply({
      workspace,
      workspaceId: workspace.id,
      conversationId: emailConversationId,
      actorUser: ownerUser,
      tone: 'Professional',
      providerOverride: mockProvider,
    });
    assert.equal(draft.autoSent, false);
    assert.equal(draft.body.includes('30-day payment terms'), true);

    // Multi-tenant isolation: outsider cannot read workspace conversation
    const outsiderRead = await outsiderAgent
      .get(`/api/communications/conversations/${emailConversationId}`)
      .set('X-Workspace-Id', outsiderWorkspaceId);
    assert.equal(outsiderRead.status, 404);

    const outsiderCrossHeader = await outsiderAgent
      .get(`/api/communications/conversations/${emailConversationId}`)
      .set('X-Workspace-Id', workspace.id);
    assert.equal([403, 404].includes(outsiderCrossHeader.status), true);
  });
});
