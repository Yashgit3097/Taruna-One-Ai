import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { db, pool } from '../src/database/db.js';
import { users, workspaces } from '../src/database/schema/index.js';
import { actionToolDefinitions } from '../src/modules/ai/tools/actionTools.js';
import { readOnlyToolDefinitions } from '../src/modules/ai/tools/readOnlyTools.js';
import { quotationCalculationService } from '../src/modules/quotations/services/quotationCalculationService.js';

const runId = `p56_${Date.now().toString(36)}`;
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

describe('Phase 5.6: Industry-Aware Dynamic Pricing Engine & Quotation Integration', () => {
  let ownerAgent;
  let outsiderAgent;
  let ownerUser;
  let workspace;
  let outsiderWorkspaceId;
  let createdQuotationId;

  const issueDate = '2026-12-10';
  const validUntil = '2027-01-31';

  before(async () => {
    ownerAgent = request.agent(app);
    outsiderAgent = request.agent(app);

    const ownerRes = await ownerAgent.post('/api/auth/register').send({
      name: 'Phase 5.6 Owner',
      email: makeEmail('owner'),
      password: 'Password123!',
    });
    assert.equal(ownerRes.status, 201);
    ownerUser = ownerRes.body.data.user;

    const wsRes = await ownerAgent.post('/api/workspaces').send({
      name: `Phase 5.6 IT Corp ${runId}`,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
    assert.equal(wsRes.status, 201);
    workspace = wsRes.body.data.workspace;

    await outsiderAgent.post('/api/auth/register').send({
      name: 'Phase 5.6 Outsider',
      email: makeEmail('outsider'),
      password: 'Password123!',
    });
    const outWsRes = await outsiderAgent.post('/api/workspaces').send({
      name: `Outsider WS ${runId}`,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
    assert.equal(outWsRes.status, 201);
    outsiderWorkspaceId = outWsRes.body.data.workspace.id;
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

  it('calculates FIXED, PER_UNIT, PER_DAY, PER_YEAR, PER_USER_PER_YEAR, PER_MILESTONE, and PERCENTAGE pricing models accurately', () => {
    const result = quotationCalculationService.calculate({
      discountType: 'NONE',
      discountValue: 0,
      items: [
        { itemType: 'SERVICE', name: 'Setup Fee', pricingModel: 'FIXED', unitPrice: 25000, taxRate: 18 },
        { itemType: 'PRODUCT', name: 'Hardware Sensor', pricingModel: 'PER_UNIT', quantity: 4, unit: 'pcs', unitPrice: 2500, taxRate: 18 },
        { itemType: 'SERVICE', name: 'Onsite Consulting', pricingModel: 'PER_DAY', durationValue: 5, unitPrice: 10000, taxRate: 18 },
        { itemType: 'SERVICE', name: 'Cloud Hosting', pricingModel: 'PER_YEAR', durationValue: 1, unitPrice: 30000, taxRate: 18 },
        { itemType: 'SERVICE', name: 'SaaS Licenses', pricingModel: 'PER_USER_PER_YEAR', quantity: 20, durationValue: 2, unitPrice: 1000, taxRate: 18 },
        { itemType: 'SERVICE', name: 'Phase 1 Milestone', pricingModel: 'PER_MILESTONE', unitPrice: 15000, taxRate: 18 },
        { itemType: 'SERVICE', name: 'Management Fee (10%)', pricingModel: 'PERCENTAGE', percentageBase: 50000, unitPrice: 10, taxRate: 18 },
      ],
    });

    // Subtotals: 25000 + 10000 + 50000 + 30000 + 40000 + 15000 + 5000 = 175000.00
    assert.equal(result.totals.subtotal, '175000.00');
    assert.equal(result.items[0].lineSubtotal, '25000.00');
    assert.equal(result.items[1].lineSubtotal, '10000.00');
    assert.equal(result.items[2].lineSubtotal, '50000.00');
    assert.equal(result.items[2].billingPeriod, 'day');
    assert.equal(result.items[3].lineSubtotal, '30000.00');
    assert.equal(result.items[4].lineSubtotal, '40000.00');
    assert.equal(result.items[5].lineSubtotal, '15000.00');
    assert.equal(result.items[6].lineSubtotal, '5000.00');
    assert.equal(result.items[6].percentageBase, '50000.00');
    // Tax 18% of 175000 = 31500.00; Grand total = 206500.00
    assert.equal(result.totals.taxAmount, '31500.00');
    assert.equal(result.totals.grandTotal, '206500.00');
  });

  it('returns and updates workspace pricingConfig in CRM config endpoints', async () => {
    const getRes = await ownerAgent
      .get('/api/workspace/crm-config')
      .set('x-workspace-id', workspace.id);
    assert.equal(getRes.status, 200);
    assert.ok(Array.isArray(getRes.body.data.pricingConfig.enabledModels));

    const patchRes = await ownerAgent
      .patch('/api/workspace/crm-profile')
      .set('x-workspace-id', workspace.id)
      .send({
        industryKey: 'IT_SERVICES',
        pricingConfig: {
          defaultModel: 'PER_USER_PER_YEAR',
          enabledModels: ['FIXED', 'PER_USER_PER_YEAR', 'PER_YEAR', 'PER_DAY', 'PERCENTAGE'],
          customUnits: ['seat', 'instance'],
        },
      });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.profile.pricingConfig.defaultModel, 'PER_USER_PER_YEAR');
  });

  it('creates quotation with dynamic pricing models and renders in-memory PDF without errors', async () => {
    const createRes = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspace.id)
      .send({
        title: 'Enterprise SaaS + Implementation',
        issueDate,
        validUntil,
        currency: 'INR',
        customerNameSnapshot: 'Acme Tech Pvt Ltd',
        items: [
          {
            itemType: 'SERVICE',
            name: 'Annual Cloud Hosting',
            pricingModel: 'PER_YEAR',
            durationValue: 1,
            unitPrice: 30000,
            taxRate: 18,
          },
          {
            itemType: 'SERVICE',
            name: 'User Licenses',
            pricingModel: 'PER_USER_PER_YEAR',
            quantity: 10,
            durationValue: 1,
            unitPrice: 1200,
            taxRate: 18,
          },
          {
            itemType: 'SERVICE',
            name: 'Initial Setup',
            pricingModel: 'FIXED',
            unitPrice: 15000,
            taxRate: 18,
          },
        ],
      });

    assert.equal(createRes.status, 201);
    createdQuotationId = createRes.body.data.quotation.id;
    // Subtotal: 30000 + 12000 + 15000 = 57000; 18% tax = 10260; total = 67260
    assert.equal(createRes.body.data.quotation.subtotal, '57000.00');
    assert.equal(createRes.body.data.quotation.grandTotal, '67260.00');

    const pdfRes = await ownerAgent
      .get(`/api/quotations/${createdQuotationId}/pdf`)
      .set('x-workspace-id', workspace.id)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    assert.equal(pdfRes.status, 200);
    assert.match(pdfRes.headers['content-type'], /application\/pdf/);
    assert.equal(pdfRes.body.subarray(0, 5).toString('ascii'), '%PDF-');
  });

  it('supports dynamic pricing models in AI create_quotation action tool', async () => {
    const createQuoteTool = actionToolDefinitions.find((t) => t.name === 'create_quotation');
    assert.ok(createQuoteTool);

    const preview = await createQuoteTool.buildPreview(
      {
        title: 'AI SaaS Proposal',
        issueDate,
        validUntil,
        currency: 'INR',
        customerNameSnapshot: 'Beta Corp',
        items: [
          {
            itemType: 'SERVICE',
            name: 'Per-User Annual Plan',
            pricingModel: 'PER_USER_PER_YEAR',
            quantity: 15,
            durationValue: 1,
            unitPrice: 2000,
            taxRate: 18,
          },
        ],
      },
      { workspace, user: ownerUser, role: 'OWNER' }
    );

    assert.equal(preview.previewData.quotationPreview.totals.subtotal, '30000.00');
    assert.equal(preview.previewData.quotationPreview.totals.grandTotal, '35400.00');
  });

  it('supports template selection (Corporate) and list_expiring_quotations in AI Copilot tools', async () => {
    const listTplTool = readOnlyToolDefinitions.find((t) => t.name === 'list_quotation_templates');
    const expiringTool = readOnlyToolDefinitions.find((t) => t.name === 'list_expiring_quotations');
    const createQuoteTool = actionToolDefinitions.find((t) => t.name === 'create_quotation');
    assert.ok(listTplTool && expiringTool && createQuoteTool);

    const tplRes = await listTplTool.execute({ q: 'Corporate' }, { workspace, user: ownerUser, role: 'OWNER' });
    const corporateTpl = tplRes.templates.find((t) => t.layoutKey === 'corporate');
    assert.ok(corporateTpl, 'Corporate built-in template should be returned');

    const preview = await createQuoteTool.buildPreview(
      {
        title: 'Corporate Template Quote',
        templateId: corporateTpl.id,
        issueDate: new Date().toISOString().slice(0, 10),
        validUntil: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        currency: 'INR',
        customerNameSnapshot: 'Delta Industries',
        items: [{ itemType: 'SERVICE', name: 'Fixed Consulting', pricingModel: 'FIXED', unitPrice: 45000, taxRate: 18 }],
      },
      { workspace, user: ownerUser, role: 'OWNER' }
    );
    assert.equal(preview.actionPayload.templateId, corporateTpl.id);

    const created = await createQuoteTool.execute(preview.actionPayload, { workspace, user: ownerUser, role: 'OWNER' });
    const expRes = await expiringTool.execute({ days: 7 }, { workspace, user: ownerUser, role: 'OWNER' });
    assert.ok(expRes.quotations.some((q) => q.id === created.entityId));
  });

  it('enforces multi-tenant isolation on Phase 5.6 quotation & CRM config endpoints', async () => {
    const crossQuoteRes = await outsiderAgent
      .get(`/api/quotations/${createdQuotationId}`)
      .set('x-workspace-id', outsiderWorkspaceId);
    assert.equal(crossQuoteRes.status, 404);

    const crossHeaderRes = await outsiderAgent
      .get(`/api/quotations/${createdQuotationId}/pdf`)
      .set('x-workspace-id', workspace.id);
    assert.equal(crossHeaderRes.status, 404);
  });
});
