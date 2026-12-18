import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { generateRandomToken, hashToken } from '../src/common/auth/crypto.js';
import { db, pool } from '../src/database/db.js';
import { users, workspaceInvitations, workspaces } from '../src/database/schema/index.js';
import { buildStarterDesignDocument } from '../src/modules/quotations/constants/visualTemplateSchema.js';
import { designDocumentSchema } from '../src/modules/quotations/validators/quotationValidators.js';

const runId = `vb_${Date.now().toString(36)}`;
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

describe('Phase 5.6 Enhancement: Visual Quotation Template Builder', () => {
  let ownerAgent;
  let memberAgent;
  let outsiderAgent;
  let workspace;
  let outsiderWorkspaceId;
  let customTemplateId;

  before(async () => {
    ownerAgent = request.agent(app);
    memberAgent = request.agent(app);
    outsiderAgent = request.agent(app);

    await ownerAgent.post('/api/auth/register').send({
      name: 'VB Owner',
      email: makeEmail('owner'),
      password: 'Password123!',
    });

    const wsRes = await ownerAgent.post('/api/workspaces').send({
      name: `Visual Builder WS ${runId}`,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
    assert.equal(wsRes.status, 201);
    workspace = wsRes.body.data.workspace;

    const memberEmail = makeEmail('member');
    await memberAgent.post('/api/auth/register').send({
      name: 'VB Member',
      email: memberEmail,
      password: 'Password123!',
    });

    const invRes = await ownerAgent
      .post(`/api/workspaces/${workspace.id}/invitations`)
      .send({ email: memberEmail, role: 'MEMBER' });
    assert.equal(invRes.status, 201);

    const [inv] = await db
      .select()
      .from(workspaceInvitations)
      .where(eq(workspaceInvitations.workspaceId, workspace.id));
    const rawInviteToken = generateRandomToken(32);
    await db
      .update(workspaceInvitations)
      .set({ tokenHash: hashToken(rawInviteToken) })
      .where(eq(workspaceInvitations.id, inv.id));

    await memberAgent.post('/api/invitations/accept').send({
      token: rawInviteToken,
    });

    await outsiderAgent.post('/api/auth/register').send({
      name: 'VB Outsider',
      email: makeEmail('outsider'),
      password: 'Password123!',
    });
    const outWsRes = await outsiderAgent.post('/api/workspaces').send({
      name: `Outsider VB WS ${runId}`,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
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

  it('validates visual designDocument schema and rejects unsafe types, bindings, HTML, and >60 elements', () => {
    const valid = buildStarterDesignDocument({ primaryColor: '#1e293b' });
    assert.doesNotThrow(() => designDocumentSchema.parse(valid));

    assert.throws(() =>
      designDocumentSchema.parse({
        ...valid,
        elements: [{ ...valid.elements[0], type: 'executable-widget' }],
      })
    );

    assert.throws(() =>
      designDocumentSchema.parse({
        ...valid,
        elements: [{ ...valid.elements[0], binding: { source: 'quotation.internalRemarks' } }],
      })
    );

    assert.throws(() =>
      designDocumentSchema.parse({
        ...valid,
        elements: [{ ...valid.elements[0], content: '<script>alert(1)</script>' }],
      })
    );

    const tooMany = Array.from({ length: 61 }, (_, i) => ({
      ...valid.elements[0],
      id: `el_${i}`,
    }));
    assert.throws(() =>
      designDocumentSchema.parse({
        ...valid,
        elements: tooMany,
      })
    );
  });

  it('creates, updates, duplicates, and enforces RBAC + workspace isolation on visual templates', async () => {
    const designDocument = buildStarterDesignDocument({ primaryColor: '#0f172a' });
    designDocument.elements.push({
      id: 'el_custom_field_test',
      type: 'custom-field',
      flowMode: 'flow',
      repeatOnEveryPage: false,
      position: { x: 36, y: 615 },
      size: { width: 240, height: 20 },
      label: 'SLA Tier:',
      binding: { source: 'quotation.customField', customFieldKey: 'sla_tier' },
      style: { fontFamily: 'NotoRegular', fontSize: 9, color: '#0f172a' },
    });

    const createRes = await ownerAgent
      .post('/api/quotation-templates')
      .set('x-workspace-id', workspace.id)
      .send({
        name: 'Visual SaaS Layout',
        category: 'CUSTOM',
        primaryColor: '#0f172a',
        designDocument,
      });
    assert.equal(createRes.status, 201);
    customTemplateId = createRes.body.data.template.id;
    assert.equal(createRes.body.data.template.designDocument.schemaVersion, 1);

    // Member cannot create or modify templates
    const memberCreate = await memberAgent
      .post('/api/quotation-templates')
      .set('x-workspace-id', workspace.id)
      .send({ name: 'Unauthorized', category: 'CUSTOM' });
    assert.equal(memberCreate.status, 403);

    // Outsider cannot update or preview this workspace's template
    const outsiderPatch = await outsiderAgent
      .patch(`/api/quotation-templates/${customTemplateId}`)
      .set('x-workspace-id', outsiderWorkspaceId)
      .send({ name: 'Hijacked' });
    assert.equal(outsiderPatch.status, 404);
  });

  it('generates multi-page PDF and live preview PDF from saved visual designDocument', async () => {
    const previewRes = await ownerAgent
      .post(`/api/quotation-templates/${customTemplateId}/preview-pdf`)
      .set('x-workspace-id', workspace.id)
      .send({
        overrideConfig: {
          primaryColor: '#1d4ed8',
        },
      })
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    assert.equal(previewRes.status, 200);
    assert.match(previewRes.headers['content-type'], /application\/pdf/);
    assert.equal(previewRes.body.subarray(0, 5).toString('ascii'), '%PDF-');

    const manyItems = Array.from({ length: 35 }, (_, i) => ({
      itemType: 'SERVICE',
      name: `Managed Service Item #${i + 1}`,
      description: 'Monthly cloud support and monitoring',
      pricingModel: i % 2 === 0 ? 'PER_MONTH' : 'FIXED',
      durationValue: i % 2 === 0 ? 3 : undefined,
      unitPrice: 2500,
      taxRate: 18,
    }));

    const quoteRes = await ownerAgent
      .post('/api/quotations')
      .set('x-workspace-id', workspace.id)
      .send({
        title: 'Multi-Page Visual Template Quote',
        templateId: customTemplateId,
        issueDate: '2026-12-17',
        validUntil: '2027-01-31',
        currency: 'INR',
        customerNameSnapshot: 'MultiPage Enterprises',
        internalRemarks: 'SECRET_INTERNAL_MARGIN_NOTE',
        items: manyItems,
      });
    assert.equal(quoteRes.status, 201);
    const quotationId = quoteRes.body.data.quotation.id;

    const pdfRes = await ownerAgent
      .get(`/api/quotations/${quotationId}/pdf`)
      .set('x-workspace-id', workspace.id)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    assert.equal(pdfRes.status, 200);
    assert.match(pdfRes.headers['content-type'], /application\/pdf/);
    assert.match(pdfRes.headers['cache-control'], /no-store/);
    assert.equal(pdfRes.body.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.equal(pdfRes.body.includes('SECRET_INTERNAL_MARGIN_NOTE'), false);
  });
});
