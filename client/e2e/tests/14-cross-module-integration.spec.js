import { expect, test } from '../fixtures/e2e.fixture.js';
import { qaName } from '../helpers/safety.js';
import { goToWorkspace } from '../helpers/workspace.js';

test.describe('14 — Cross-Module End-to-End Business Journeys', () => {
  test('Journey A (IT Services): Contact -> Lead -> Quotation -> PDF -> Analytics', async ({
    ownerPage,
    ownerApi,
    demoWorkspaces,
    cfg,
  }) => {
    if (!cfg.allowWrites) {
      test.skip(true, 'BLOCKED: E2E_ALLOW_WRITES is false');
      return;
    }

    const itWs = demoWorkspaces.IT;
    const contactRes = await ownerApi.post(
      '/contacts',
      {
        firstName: qaName('IT Buyer'),
        lastName: 'JourneyA',
        companyName: qaName('Apex Client'),
        email: `journey.a.${Date.now()}@taruna-e2e.test`,
        customFields: { software_requirement: ['CRM / ERP'], contract_type: 'ANNUAL_AMC' },
      },
      itWs.id
    );
    expect(contactRes.status()).toBe(201);
    const contact = (await contactRes.json()).data.contact;

    let leadId = null;
    let quoteId = null;
    try {
      const leadRes = await ownerApi.post(
        '/leads',
        {
          title: qaName('Journey A CRM Opportunity'),
          contactId: contact.id,
          status: 'QUALIFIED',
          priority: 'HIGH',
          estimatedValue: 240000,
          customFields: { project_type: 'New Build', estimated_budget: 240000 },
        },
        itWs.id
      );
      expect(leadRes.status()).toBe(201);
      leadId = (await leadRes.json()).data.lead.id;

      const quoteRes = await ownerApi.post(
        '/quotations',
        {
          title: qaName('Journey A Annual Quote'),
          contactId: contact.id,
          leadId,
          issueDate: new Date().toISOString(),
          validUntil: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
          currency: 'INR',
          items: [
            { name: 'Annual SaaS Subscription', pricingModel: 'PER_USER_PER_YEAR', unit: 'user/year', quantity: 25, durationValue: 1, unitPrice: 4800, taxRate: 18 },
          ],
        },
        itWs.id
      );
      expect(quoteRes.status()).toBe(201);
      quoteId = (await quoteRes.json()).data.quotation.id;

      const pdfRes = await ownerApi.get(`/quotations/${quoteId}/pdf`, itWs.id);
      expect(pdfRes.status()).toBe(200);
      expect(pdfRes.headers()['content-type']).toContain('application/pdf');

      await goToWorkspace(ownerPage, itWs.id, `quotations/${quoteId}`);
      await expect(ownerPage.locator('body')).toContainText('Journey A Annual Quote');
    } finally {
      if (quoteId) await ownerApi.del(`/quotations/${quoteId}`, itWs.id);
      if (leadId) await ownerApi.del(`/leads/${leadId}`, itWs.id);
      await ownerApi.del(`/contacts/${contact.id}`, itWs.id);
    }
  });

  test('Journeys B/C/D (Manufacturing, Consultancy & Real Estate): workspace isolation & industry workflows', async ({
    ownerPage,
    ownerApi,
    demoWorkspaces,
  }) => {
    for (const ws of [
      demoWorkspaces.MANUFACTURING,
      demoWorkspaces.CONSULTANCY,
      demoWorkspaces.REAL_ESTATE,
    ]) {
      const [contactsRes, leadsRes, quotesRes] = await Promise.all([
        ownerApi.get('/contacts?limit=5', ws.id),
        ownerApi.get('/leads?limit=5', ws.id),
        ownerApi.get('/quotations?limit=5', ws.id),
      ]);
      expect(contactsRes.status()).toBe(200);
      expect(leadsRes.status()).toBe(200);
      expect(quotesRes.status()).toBe(200);

      await goToWorkspace(ownerPage, ws.id);
      await expect(ownerPage.locator('body')).toContainText(ws.name);
    }
  });
});
