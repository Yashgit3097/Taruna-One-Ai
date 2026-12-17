import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { generateRandomToken, hashToken } from '../src/common/auth/crypto.js';
import { db, pool } from '../src/database/db.js';
import { users, workspaceInvitations, workspaces } from '../src/database/schema/index.js';
import { buildSystemPrompt } from '../src/modules/ai/prompts/systemPrompt.js';
import { readOnlyToolDefinitions } from '../src/modules/ai/tools/readOnlyTools.js';
import { crmConfigService } from '../src/modules/crmConfig/services/crmConfigService.js';

const runId = `p55crm_${Date.now().toString(36)}`;
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

describe('Phase 5.5: Industry-Aware CRM Setup & Dynamic Customer Schemas', () => {
  let ownerAgent;
  let memberAgent;
  let outsiderAgent;
  let ownerUser;
  let workspaceA;
  let workspaceB;
  let contactId;
  let leadId;

  before(async () => {
    ownerAgent = request.agent(app);
    memberAgent = request.agent(app);
    outsiderAgent = request.agent(app);

    const ownerReg = await ownerAgent.post('/api/auth/register').send({
      name: 'CRM Config Owner',
      email: makeEmail('crm_cfg_owner'),
      password: 'StrongPassword#123',
    });
    ownerUser = ownerReg.body.data.user;

    const wsARes = await ownerAgent.post('/api/workspaces').send({
      name: `IT Workspace ${runId}`,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
    workspaceA = wsARes.body.data.workspace;

    // Invite MEMBER
    const memberEmail = makeEmail('crm_cfg_member');
    await ownerAgent
      .post(`/api/workspaces/${workspaceA.id}/invitations`)
      .send({ email: memberEmail, role: 'MEMBER' });
    const [inv] = await db
      .select()
      .from(workspaceInvitations)
      .where(eq(workspaceInvitations.workspaceId, workspaceA.id));
    const rawInviteToken = generateRandomToken(32);
    await db
      .update(workspaceInvitations)
      .set({ tokenHash: hashToken(rawInviteToken) })
      .where(eq(workspaceInvitations.id, inv.id));
    await memberAgent.post('/api/auth/register').send({
      name: 'CRM Config Member',
      email: memberEmail,
      password: 'StrongPassword#123',
    });
    await memberAgent.post('/api/invitations/accept').send({ token: rawInviteToken });

    // Workspace B (Outsider)
    await outsiderAgent.post('/api/auth/register').send({
      name: 'CRM Config Outsider',
      email: makeEmail('crm_cfg_outsider'),
      password: 'StrongPassword#123',
    });
    const wsBRes = await outsiderAgent.post('/api/workspaces').send({
      name: `Mfg Workspace ${runId}`,
      currency: 'USD',
    });
    workspaceB = wsBRes.body.data.workspace;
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

  it('lists starter profiles, generates validated AI setup proposal, and approves IT workspace config', async () => {
    const startersRes = await ownerAgent
      .get('/api/workspace/crm-setup/starters')
      .set('x-workspace-id', workspaceA.id);
    assert.equal(startersRes.status, 200);
    assert.ok(startersRes.body.data.starters.length >= 4);

    // Mock Gemini structured JSON generation
    const aiGen = await crmConfigService.generateSetupProposal({
      input: {
        businessName: workspaceA.name,
        industryKey: 'IT_SERVICES',
        businessDescription: 'Enterprise cloud and AMC support',
      },
      providerOverride: {
        async generate() {
          return {
            text: JSON.stringify({
              industryKey: 'IT_SERVICES',
              businessType: 'Cloud & AMC Services',
              businessDescription: 'Enterprise cloud and AMC support',
              productsOrServices: 'Cloud Migration, AMC',
              terminology: { contactLabel: 'Client', contactsLabel: 'Clients', leadLabel: 'Opportunity', leadsLabel: 'Opportunities' },
              aiContext: 'IT workspace tracking AMC renewals and cloud budgets.',
              contactFields: [
                {
                  fieldKey: 'contract_type',
                  label: 'Contract Type',
                  fieldType: 'SELECT',
                  options: [
                    { value: 'ANNUAL_AMC', label: 'Annual AMC' },
                    { value: 'RETAINER', label: 'Retainer' },
                  ],
                  required: true,
                },
                {
                  fieldKey: 'renewal_date',
                  label: 'Renewal Date',
                  fieldType: 'DATE',
                  required: false,
                },
              ],
              leadFields: [
                {
                  fieldKey: 'estimated_budget',
                  label: 'Estimated Budget',
                  fieldType: 'CURRENCY',
                  required: false,
                },
              ],
              leadStages: [
                { stageKey: 'NEW', label: 'New Inquiry', displayOrder: 0, isDefault: true, outcome: 'OPEN' },
                { stageKey: 'TECH_REVIEW', label: 'Technical Review', displayOrder: 1, isDefault: false, outcome: 'OPEN' },
                { stageKey: 'WON', label: 'Won', displayOrder: 2, isClosed: true, outcome: 'WON' },
                { stageKey: 'LOST', label: 'Lost', displayOrder: 3, isClosed: true, outcome: 'LOST' },
              ],
              activityTypes: [
                { activityKey: 'AMC_CALL', label: 'AMC Renewal Call', defaultDuration: 20, displayOrder: 0 },
              ],
            }),
          };
        },
      },
    });
    assert.equal(aiGen.source, 'gemini');

    // Invalid proposal rejected
    const badApprove = await ownerAgent
      .post('/api/workspace/crm-setup/approve')
      .set('x-workspace-id', workspaceA.id)
      .send({ ...aiGen.proposal, leadStages: [{ stageKey: 'ONLY_ONE', label: 'Only One', outcome: 'OPEN' }] });
    assert.equal(badApprove.status, 400);

    // Valid approval persists configuration
    const approveRes = await ownerAgent
      .post('/api/workspace/crm-setup/approve')
      .set('x-workspace-id', workspaceA.id)
      .send(aiGen.proposal);
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.profile.setupCompleted, true);
    assert.equal(approveRes.body.data.terminology.contactLabel, 'Client');
    assert.equal(approveRes.body.data.contactFields.length, 2);
  });

  it('validates, stores, filters, and safely archives custom fields on contacts and leads', async () => {
    // Reject unknown field key
    const badKey = await ownerAgent
      .post('/api/contacts')
      .set('x-workspace-id', workspaceA.id)
      .send({
        firstName: 'Rohan',
        customFields: { unknown_hack_key: '123' },
      });
    assert.equal(badKey.status, 400);

    // Reject missing required field (contract_type)
    const missingReq = await ownerAgent
      .post('/api/contacts')
      .set('x-workspace-id', workspaceA.id)
      .send({
        firstName: 'Rohan',
        customFields: {},
      });
    assert.equal(missingReq.status, 400);

    // Create valid contact with custom fields
    const createdContact = await ownerAgent
      .post('/api/contacts')
      .set('x-workspace-id', workspaceA.id)
      .send({
        firstName: 'Rohan',
        lastName: 'Mehta',
        companyName: 'Mehta FinTech',
        customFields: {
          contract_type: 'ANNUAL_AMC',
          renewal_date: '2027-04-15',
        },
      });
    assert.equal(createdContact.status, 201);
    contactId = createdContact.body.data.contact.id;
    assert.equal(createdContact.body.data.contact.customFields.contract_type, 'ANNUAL_AMC');

    // Filter contacts by custom field
    const filtered = await ownerAgent
      .get('/api/contacts?cfKey=contract_type&cfValue=ANNUAL_AMC')
      .set('x-workspace-id', workspaceA.id);
    assert.equal(filtered.status, 200);
    assert.ok(filtered.body.data.items.some((c) => c.id === contactId));

    // Create lead with custom stage TECH_REVIEW and custom field
    const createdLead = await ownerAgent
      .post('/api/leads')
      .set('x-workspace-id', workspaceA.id)
      .send({
        title: 'Cloud Migration Phase 2',
        contactId,
        status: 'TECH_REVIEW',
        customFields: { estimated_budget: 450000 },
      });
    assert.equal(createdLead.status, 201);
    leadId = createdLead.body.data.lead.id;
    assert.equal(createdLead.body.data.lead.status, 'TECH_REVIEW');
    assert.equal(createdLead.body.data.lead.customFields.estimated_budget, 450000);

    // Reject invalid stage
    const badStage = await ownerAgent
      .patch(`/api/leads/${leadId}/status`)
      .set('x-workspace-id', workspaceA.id)
      .send({ status: 'NONEXISTENT_STAGE' });
    assert.equal(badStage.status, 400);

    // Deleting a field in use archives it instead of destroying contact data
    const cfg = await crmConfigService.getWorkspaceConfig(workspaceA.id);
    const contractField = cfg.contactFields.find((f) => f.fieldKey === 'contract_type');
    const delRes = await ownerAgent
      .delete(`/api/workspace/crm-fields/${contractField.id}`)
      .set('x-workspace-id', workspaceA.id);
    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.data.archived, true);
    assert.ok(delRes.body.data.affectedCount >= 1);

    const checkContact = await ownerAgent
      .get(`/api/contacts/${contactId}`)
      .set('x-workspace-id', workspaceA.id);
    assert.equal(checkContact.body.data.contact.customFields.contract_type, 'ANNUAL_AMC');
  });

  it('enforces multi-tenant isolation, RBAC, and injects workspace CRM context into AI Copilot', async () => {
    // MEMBER cannot approve or create fields
    const memberCreateField = await memberAgent
      .post('/api/workspace/crm-fields')
      .set('x-workspace-id', workspaceA.id)
      .send({
        entityType: 'CONTACT',
        fieldKey: 'member_hack',
        label: 'Member Hack',
        fieldType: 'TEXT',
      });
    assert.equal(memberCreateField.status, 403);

    // Outsider cannot read Workspace A config
    const crossCfg = await outsiderAgent
      .get('/api/workspace/crm-config')
      .set('x-workspace-id', workspaceA.id);
    assert.equal(crossCfg.status, 404);

    // AI Copilot tools & system prompt reflect Workspace A config
    const ctx = { workspace: workspaceA, user: ownerUser, role: 'OWNER' };
    const profileTool = readOnlyToolDefinitions.find((t) => t.name === 'get_workspace_crm_profile');
    const cfgTool = readOnlyToolDefinitions.find((t) => t.name === 'get_workspace_crm_configuration');
    assert.ok(profileTool && cfgTool);

    const profOut = await profileTool.execute({}, ctx);
    assert.equal(profOut.profile.industryKey, 'IT_SERVICES');

    const cfgOut = await cfgTool.execute({}, ctx);
    const prompt = buildSystemPrompt({
      workspace: workspaceA,
      user: ownerUser,
      role: 'OWNER',
      crmConfig: cfgOut,
    });
    assert.ok(prompt.includes('IT_SERVICES'));
    assert.ok(prompt.includes('TECH_REVIEW'));
    assert.ok(prompt.includes('estimated_budget'));
  });

  it('supports AI-suggested and custom quotation fields across creation, validation, PDF, and AI context', async () => {
    const createQField = await ownerAgent
      .post('/api/workspace/crm-fields')
      .set('x-workspace-id', workspaceA.id)
      .send({
        entityType: 'QUOTATION',
        fieldKey: 'delivery_terms',
        label: 'Delivery Terms',
        fieldType: 'SELECT',
        options: [
          { value: 'Ex-Works', label: 'Ex-Works' },
          { value: 'CIF', label: 'CIF' },
        ],
        required: true,
      });
    assert.equal(createQField.status, 201);

    // Missing required quotation custom field rejected
    const missingQField = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspaceA.id)
      .send({
        title: 'Missing Custom Field Quote',
        contactId,
        issueDate: '2026-12-17',
        validUntil: '2027-01-15',
        currency: 'INR',
        items: [
          { itemType: 'SERVICE', name: 'Cloud Setup', quantity: 1, unit: 'lot', unitPrice: 25000, taxRate: 18 },
        ],
      });
    assert.equal(missingQField.status, 400);

    // Valid quotation with customFields succeeds and renders PDF
    const validQuote = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspaceA.id)
      .send({
        title: 'Custom Schema Quote',
        contactId,
        issueDate: '2026-12-17',
        validUntil: '2027-01-15',
        currency: 'INR',
        customFields: { delivery_terms: 'CIF' },
        items: [
          { itemType: 'SERVICE', name: 'Cloud Setup', quantity: 1, unit: 'lot', unitPrice: 25000, taxRate: 18 },
        ],
      });
    assert.equal(validQuote.status, 201);
    assert.equal(validQuote.body.data.quotation.customFields.delivery_terms, 'CIF');

    const pdfRes = await ownerAgent
      .get(`/api/quotations/${validQuote.body.data.quotation.id}/pdf`)
      .set('x-workspace-id', workspaceA.id);
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.body.subarray(0, 5).toString('utf8'), '%PDF-');

    const cfg = await crmConfigService.getWorkspaceConfig(workspaceA.id);
    const prompt = buildSystemPrompt({
      workspace: workspaceA,
      user: ownerUser,
      role: 'OWNER',
      crmConfig: cfg,
    });
    assert.ok(prompt.includes('delivery_terms'));
  });
});
