import { expect, test } from '../fixtures/e2e.fixture.js';
import { qaName } from '../helpers/safety.js';
import { goToWorkspace } from '../helpers/workspace.js';

test.describe('08 — Quotations, Dynamic Pricing Engine, PDF & Visual Builder', () => {
  test('verifies seeded quotations, creates multi-model QA quotation with authoritative totals, and renders in-memory PDF', async ({
    ownerPage,
    ownerApi,
    demoWorkspaces,
    cfg,
  }) => {
    const itWs = demoWorkspaces.IT;

    await goToWorkspace(ownerPage, itWs.id, 'quotations');
    await expect(ownerPage.locator('body')).toContainText(/Quotations|QUO-/i);

    if (!cfg.allowWrites) {
      test.skip(true, 'BLOCKED: E2E_ALLOW_WRITES is false');
      return;
    }

    const contactsRes = await ownerApi.get('/contacts?limit=1', itWs.id);
    const contact = (await contactsRes.json()).data.items[0];
    const issueDate = new Date().toISOString();
    const validUntil = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();

    const title = qaName('Multi-Model Quote');
    const createRes = await ownerApi.post(
      '/quotations',
      {
        title,
        contactId: contact.id,
        issueDate,
        validUntil,
        currency: 'INR',
        discountType: 'NONE',
        discountValue: 0,
        items: [
          { name: 'Fixed Setup', pricingModel: 'FIXED', unit: 'project', quantity: 1, unitPrice: 25000, taxRate: 18 },
          { name: 'Per Unit Supply', pricingModel: 'PER_UNIT', unit: 'unit', quantity: 500, unitPrice: 200, taxRate: 18 },
          { name: 'Annual Seats', pricingModel: 'PER_USER_PER_YEAR', unit: 'user/year', quantity: 20, durationValue: 1, unitPrice: 1000, taxRate: 18 },
          { name: 'Consulting Days', pricingModel: 'PER_DAY', unit: 'day', quantity: 5, unitPrice: 10000, taxRate: 18 },
          { name: 'Delivery Milestone 1', pricingModel: 'PER_MILESTONE', unit: 'milestone', quantity: 1, unitPrice: 15000, taxRate: 18 },
          { name: 'Delivery Milestone 2', pricingModel: 'PER_MILESTONE', unit: 'milestone', quantity: 1, unitPrice: 15000, taxRate: 18 },
          { name: 'Commission Fee', pricingModel: 'PERCENTAGE', unit: 'percent', quantity: 1, unitPrice: 2, percentageBase: 5000000, taxRate: 18 },
        ],
      },
      itWs.id
    );
    expect(createRes.status()).toBe(201);
    const quote = (await createRes.json()).data.quotation;
    // 25000 + 100000 + 20000 + 50000 + 30000 + 100000 = 325000 subtotal; +18% tax = 383500
    expect(Number(quote.subtotal)).toBe(325000);
    expect(Number(quote.taxAmount)).toBe(58500);
    expect(Number(quote.grandTotal)).toBe(383500);

    try {
      // Verify PDF endpoint returns valid application/pdf
      const pdfRes = await ownerApi.get(`/quotations/${quote.id}/pdf`, itWs.id);
      expect(pdfRes.status()).toBe(200);
      expect(pdfRes.headers()['content-type']).toContain('application/pdf');
      const pdfBuf = await pdfRes.body();
      expect(pdfBuf.subarray(0, 4).toString()).toBe('%PDF');

      // Open details page in UI
      await goToWorkspace(ownerPage, itWs.id, `quotations/${quote.id}`);
      await expect(ownerPage.locator('body')).toContainText(title);
      await expect(ownerPage.locator('body')).toContainText(quote.quotationNumber);
    } finally {
      await ownerApi.del(`/quotations/${quote.id}`, itWs.id);
    }
  });

  test('opens Quotation Template Gallery and Visual Template Builder', async ({
    ownerPage,
    ownerApi,
    demoWorkspaces,
  }) => {
    const itWs = demoWorkspaces.IT;
    await goToWorkspace(ownerPage, itWs.id, 'quotations/templates');
    await expect(ownerPage.locator('body')).toContainText(/Professional Classic|Corporate/i);

    const tplsRes = await ownerApi.get('/quotation-templates', itWs.id);
    expect(tplsRes.status()).toBe(200);
    const templates = (await tplsRes.json()).data.templates || [];
    const targetTpl = templates.find((t) => !t.designDocument) || templates[0];
    if (!targetTpl) {
      test.skip(true, 'BLOCKED: No quotation template found');
      return;
    }

    await goToWorkspace(ownerPage, itWs.id, `quotations/templates/${targetTpl.id}/design`);
    await expect(ownerPage.locator('body')).toContainText(/Elements|Properties|Save/i);
  });
});
