import { expect, test } from '../fixtures/e2e.fixture.js';
import { qaName } from '../helpers/safety.js';
import { goToWorkspace } from '../helpers/workspace.js';

test.describe('04 — Contacts CRUD, Search & Persistence', () => {
  test('displays seeded contacts, creates disposable QA contact, persists across reload, and cleans up', async ({
    ownerPage,
    ownerApi,
    demoWorkspaces,
    cfg,
  }) => {
    const itWs = demoWorkspaces.IT;
    await goToWorkspace(ownerPage, itWs.id, 'contacts');
    await expect(ownerPage.locator('body')).toContainText(/Contacts/i);
    await expect(ownerPage.locator('body')).toContainText('20');

    if (!cfg.allowWrites) {
      test.skip(true, 'BLOCKED: E2E_ALLOW_WRITES is false');
      return;
    }

    const firstName = qaName('Contact');
    const email = `e2e.${Date.now()}@taruna-e2e.test`;
    const createRes = await ownerApi.post(
      '/contacts',
      {
        firstName,
        lastName: 'Tester',
        companyName: qaName('Corp'),
        email,
        phone: '+91-98111-22334',
        contactType: 'PERSON',
        customFields: {
          software_requirement: ['Web App'],
          contract_type: 'FIXED_PRICE',
        },
      },
      itWs.id
    );
    expect(createRes.status()).toBe(201);
    const created = (await createRes.json()).data.contact;

    try {
      await ownerPage.reload();
      await goToWorkspace(ownerPage, itWs.id, `contacts/${created.id}`);
      await expect(ownerPage.locator('body')).toContainText(firstName);
    } finally {
      await ownerApi.del(`/contacts/${created.id}`, itWs.id);
    }
  });
});
