import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { amountInWords, formatCurrency } from '../src/common/utils/currency.js';
import { db, pool } from '../src/database/db.js';
import { users, workspaces } from '../src/database/schema/index.js';
import { actionToolDefinitions } from '../src/modules/ai/tools/actionTools.js';
import { readOnlyToolDefinitions } from '../src/modules/ai/tools/readOnlyTools.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');

const runId = `p54_${Date.now().toString(36)}`;
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

describe('Phase 5.4: Dynamic In-Memory Quotation PDF, Currency, Unicode & Templates', () => {
  let ownerAgent;
  let outsiderAgent;
  let ownerUser;
  let workspace;
  let outsiderWorkspaceId;
  let contactId;
  let quotationId;
  let multiPageQuotationId;
  let defaultTemplateId;
  let secondaryTemplateId;
  let outsiderTemplateId;

  const issueDate = '2026-12-16';
  const validUntil = '2026-12-31';

  before(async () => {
    ownerAgent = request.agent(app);
    outsiderAgent = request.agent(app);

    const ownerReg = await ownerAgent.post('/api/auth/register').send({
      name: 'P54 Owner',
      email: makeEmail('p54_owner'),
      password: 'StrongPassword#123',
    });
    ownerUser = ownerReg.body.data.user;

    const wsRes = await ownerAgent.post('/api/workspaces').send({
      name: `P54 Workspace ${runId}`,
      currency: 'INR',
    });
    workspace = wsRes.body.data.workspace;

    const outsiderReg = await outsiderAgent.post('/api/auth/register').send({
      name: 'P54 Outsider',
      email: makeEmail('p54_outsider'),
      password: 'StrongPassword#123',
    });
    assert.equal(outsiderReg.status, 201);

    const outWsRes = await outsiderAgent.post('/api/workspaces').send({
      name: `P54 Outsider WS ${runId}`,
      currency: 'USD',
    });
    outsiderWorkspaceId = outWsRes.body.data.workspace.id;

    const contactRes = await ownerAgent
      .post('/api/contacts')
      .set('x-workspace-id', workspace.id)
      .send({
        firstName: 'Anita',
        lastName: 'Sharma',
        companyName: 'Apex Industrial Co',
        email: 'anita@apexindustrial.test',
        phone: '+91-9876543210',
        address: '42 Industrial Estate, Phase II, Pune, Maharashtra 411019',
        contactType: 'COMPANY',
      });
    assert.equal(contactRes.status, 201);
    contactId = contactRes.body.data.contact.id;

    const quoteRes = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspace.id)
      .send({
        title: 'Industrial Valve Supply',
        contactId,
        issueDate,
        validUntil,
        currency: 'INR',
        notes: 'Delivery within 7 business days.',
        termsAndConditions: '50% advance payment. Balance against delivery.',
        internalRemarks: 'SECRET_INTERNAL_MARGIN_NOTE_DO_NOT_EXPOSE',
        items: [
          {
            itemType: 'PRODUCT',
            name: 'High-Pressure Control Valve',
            sku: 'VLV-316L-01',
            description:
              'Stainless steel 316L industrial control valve with pneumatic actuator and precision calibration certificate.',
            quantity: 4,
            unit: 'pcs',
            unitPrice: 12500,
            discountType: 'PERCENTAGE',
            discountValue: 5,
            taxRate: 18,
          },
          {
            itemType: 'SERVICE',
            name: 'On-site Installation & Commissioning',
            description: 'Includes pressure testing and operator handover.',
            quantity: 1,
            unit: 'lot',
            unitPrice: 8000,
            discountType: 'NONE',
            discountValue: 0,
            taxRate: 18,
          },
        ],
      });
    assert.equal(quoteRes.status, 201);
    quotationId = quoteRes.body.data.quotation.id;

    // 50-item quotation for multi-page stress test
    const fiftyItems = Array.from({ length: 50 }, (_, i) => ({
      itemType: 'PRODUCT',
      name: `Precision Component #${i + 1}`,
      sku: `CMP-${String(i + 1).padStart(3, '0')}`,
      description:
        'Extended specification line item to verify multi-page table continuation, repeating headers, and footer page numbering across A4 pages.',
      quantity: 2,
      unit: 'nos',
      unitPrice: 1500,
      discountType: 'NONE',
      discountValue: 0,
      taxRate: 18,
    }));

    const multiRes = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspace.id)
      .send({
        title: 'Multi-Page Bulk Supply (50 Items)',
        contactId,
        issueDate,
        validUntil,
        currency: 'INR',
        items: fiftyItems,
      });
    assert.equal(multiRes.status, 201);
    multiPageQuotationId = multiRes.body.data.quotation.id;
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

  it('formats currencies with locale grouping and generates accurate amount in words', () => {
    assert.equal(formatCurrency(25000, 'INR'), '₹25,000.00');
    assert.equal(formatCurrency(100000, 'INR'), '₹1,00,000.00');
    assert.equal(formatCurrency(1000000, 'INR'), '₹10,00,000.00');
    assert.equal(formatCurrency(1250, 'USD'), '$1,250.00');
    assert.equal(formatCurrency(1250, 'EUR'), '€1,250.00');
    assert.equal(formatCurrency(1250, 'GBP'), '£1,250.00');
    assert.match(formatCurrency(1250, 'AED'), /AED\s*1,250\.00/);
    assert.match(formatCurrency(100, 'XYZ_BAD'), /XYZ_BAD 100\.00/);

    assert.equal(amountInWords(25000, 'INR'), 'Rupees Twenty Five Thousand Only');
    assert.equal(amountInWords(25, 'USD'), 'Twenty Five US Dollars Only');
    assert.equal(amountInWords(100, 'XYZ'), null);
  });

  it('generates a valid A4 PDF in memory without creating permanent disk files', async () => {
    const res = await ownerAgent
      .get(`/api/quotations/${quotationId}/pdf`)
      .set('x-workspace-id', workspace.id);

    assert.equal(res.status, 200);
    assert.equal(res.headers['content-type'], 'application/pdf');
    assert.match(res.headers['content-disposition'], /^attachment; filename="QUO-/);
    assert.match(res.headers['cache-control'], /no-store/);

    const pdfPrefix = Buffer.isBuffer(res.body)
      ? res.body.subarray(0, 5).toString('utf8')
      : String(res.text || '').slice(0, 5);
    assert.equal(pdfPrefix, '%PDF-');

    // Verify no permanent storage directory was created
    await assert.rejects(
      () => fs.access(path.join(serverRoot, 'storage', 'quotations')),
      { code: 'ENOENT' }
    );
  });

  it('supports inline PDF preview and 50-item multi-page PDF generation', async () => {
    const inlineRes = await ownerAgent
      .get(`/api/quotations/${quotationId}/pdf?mode=inline`)
      .set('x-workspace-id', workspace.id);
    assert.equal(inlineRes.status, 200);
    assert.match(inlineRes.headers['content-disposition'], /^inline;/);

    const multiPdfRes = await ownerAgent
      .get(`/api/quotations/${multiPageQuotationId}/pdf`)
      .set('x-workspace-id', workspace.id);
    assert.equal(multiPdfRes.status, 200);
    assert.equal(multiPdfRes.headers['content-type'], 'application/pdf');
    assert.ok(multiPdfRes.body.length > 5000);
  });

  it('manages quotation templates, enforces default deletion rules, and rejects cross-workspace templates', async () => {
    const create1 = await ownerAgent
      .post('/api/quotation-templates')
      .set('x-workspace-id', workspace.id)
      .send({
        name: 'Corporate Branded',
        isDefault: true,
        primaryColor: '#111827',
        companyName: 'Taruna Engineering Pvt Ltd',
        companyEmail: 'sales@taruna.test',
        gstin: '24AABCT1234E1Z5',
        defaultCurrency: 'INR',
      });
    assert.equal(create1.status, 201);
    defaultTemplateId = create1.body.data.template.id;

    const create2 = await ownerAgent
      .post('/api/quotation-templates')
      .set('x-workspace-id', workspace.id)
      .send({
        name: 'Minimalist Slate',
        isDefault: false,
        primaryColor: '#334155',
      });
    assert.equal(create2.status, 201);
    secondaryTemplateId = create2.body.data.template.id;

    const update2 = await ownerAgent
      .patch(`/api/quotation-templates/${secondaryTemplateId}`)
      .set('x-workspace-id', workspace.id)
      .send({ description: 'Updated minimalist layout' });
    assert.equal(update2.status, 200);
    assert.equal(update2.body.data.template.description, 'Updated minimalist layout');

    const outTpl = await outsiderAgent
      .post('/api/quotation-templates')
      .set('x-workspace-id', outsiderWorkspaceId)
      .send({ name: 'Outsider Template', isDefault: true });
    assert.equal(outTpl.status, 201);
    outsiderTemplateId = outTpl.body.data.template.id;

    const crossTplRes = await ownerAgent
      .get(`/api/quotations/${quotationId}/pdf?templateId=${outsiderTemplateId}`)
      .set('x-workspace-id', workspace.id);
    assert.equal(crossTplRes.status, 404);

    // Delete non-default succeeds
    const delSecondary = await ownerAgent
      .delete(`/api/quotation-templates/${secondaryTemplateId}`)
      .set('x-workspace-id', workspace.id);
    assert.equal(delSecondary.status, 200);

    // Delete default fails safely
    const delDefault = await ownerAgent
      .delete(`/api/quotation-templates/${defaultTemplateId}`)
      .set('x-workspace-id', workspace.id);
    assert.equal(delDefault.status, 400);
  });

  it('records generation history without storageKey and enforces workspace isolation', async () => {
    const brandedRes = await ownerAgent
      .get(`/api/quotations/${quotationId}/pdf?templateId=${defaultTemplateId}`)
      .set('x-workspace-id', workspace.id);
    assert.equal(brandedRes.status, 200);

    const listRes = await ownerAgent
      .get(`/api/quotations/${quotationId}/documents`)
      .set('x-workspace-id', workspace.id);
    assert.equal(listRes.status, 200);
    assert.ok(listRes.body.data.documents.length >= 2);
    assert.equal(listRes.body.data.documents[0].storageKey, null);
    assert.equal(listRes.body.data.documents[0].templateName, 'Corporate Branded');

    // Cross-workspace rejection
    const crossList = await outsiderAgent
      .get(`/api/quotations/${quotationId}/documents`)
      .set('x-workspace-id', outsiderWorkspaceId);
    assert.equal(crossList.status, 404);

    const crossPdf = await outsiderAgent
      .get(`/api/quotations/${quotationId}/pdf`)
      .set('x-workspace-id', outsiderWorkspaceId);
    assert.equal(crossPdf.status, 404);

    // Unauthenticated rejection
    const unauthPdf = await request(app).get(`/api/quotations/${quotationId}/pdf`);
    assert.equal(unauthPdf.status, 401);
  });

  it('supports AI Copilot search_quotations, list_quotation_documents, and generate_quotation_pdf tools', async () => {
    const ctx = {
      workspace,
      user: ownerUser,
      role: 'OWNER',
    };

    const searchTool = readOnlyToolDefinitions.find((t) => t.name === 'search_quotations');
    const listDocsTool = readOnlyToolDefinitions.find((t) => t.name === 'list_quotation_documents');
    const genPdfTool = actionToolDefinitions.find((t) => t.name === 'generate_quotation_pdf');

    assert.ok(searchTool);
    assert.ok(listDocsTool);
    assert.ok(genPdfTool);

    const searchResult = await searchTool.execute({ q: 'Industrial Valve' }, ctx);
    assert.ok(searchResult.quotations.some((q) => q.id === quotationId));

    const docsResult = await listDocsTool.execute({ quotationId }, ctx);
    assert.ok(docsResult.documents.length >= 2);
    assert.match(docsResult.note, /not permanently stored/i);

    const prepared = await genPdfTool.prepare({ quotationId }, ctx);
    assert.equal(prepared.actionType, 'GENERATE_QUOTATION_PDF');
    assert.equal(prepared.payload.quotationId, quotationId);

    const executed = await genPdfTool.execute(prepared.payload, ctx);
    assert.equal(executed.entityType, 'QUOTATION_PDF');
    assert.equal(executed.quotationId, quotationId);
    assert.ok(executed.fileName.endsWith('.pdf'));
  });
});
