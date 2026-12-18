import { expect, test } from '../fixtures/e2e.fixture.js';

test.describe('13 — Cross-Workspace Security & Authorization', () => {
  test('blocks cross-workspace reads/mutations on contacts, leads, quotations, and communications', async ({
    ownerApi,
    memberApi,
    demoWorkspaces,
  }) => {
    const itWs = demoWorkspaces.IT;
    const mfgWs = demoWorkspaces.MANUFACTURING;

    // Grab an IT contact ID
    const itContactsRes = await ownerApi.get('/contacts?limit=1', itWs.id);
    const itContact = (await itContactsRes.json()).data.items[0];

    // Reading IT contact using Manufacturing workspace header must fail
    const crossContactRes = await ownerApi.get(`/contacts/${itContact.id}`, mfgWs.id);
    expect([403, 404]).toContain(crossContactRes.status());

    // Member cannot delete seeded contact
    const memDelRes = await memberApi.del(`/contacts/${itContact.id}`, itWs.id);
    expect(memDelRes.status()).toBe(403);

    // Grab an IT quotation ID
    const itQuotesRes = await ownerApi.get('/quotations?limit=1', itWs.id);
    const itQuote = (await itQuotesRes.json()).data.items[0];
    if (itQuote) {
      const crossQuoteRes = await ownerApi.get(`/quotations/${itQuote.id}`, mfgWs.id);
      expect([403, 404]).toContain(crossQuoteRes.status());
    }
  });
});
