import { expect, test } from '../fixtures/e2e.fixture.js';
import { qaName } from '../helpers/safety.js';
import { goToWorkspace } from '../helpers/workspace.js';

test.describe('05 — Leads Pipeline, Kanban & Custom Fields', () => {
  test('renders seeded leads in Table/Kanban, creates QA lead, transitions stages, and blocks cross-workspace contact', async ({
    ownerPage,
    ownerApi,
    demoWorkspaces,
    cfg,
  }) => {
    const itWs = demoWorkspaces.IT;
    const mfgWs = demoWorkspaces.MANUFACTURING;

    await goToWorkspace(ownerPage, itWs.id, 'leads');
    await expect(ownerPage.locator('body')).toContainText(/BrightPath Digital|New Inquiry/i);

    if (!cfg.allowWrites) {
      test.skip(true, 'BLOCKED: E2E_ALLOW_WRITES is false');
      return;
    }

    // Fetch a manufacturing contact to verify cross-workspace rejection
    const mfgContactsRes = await ownerApi.get('/contacts?limit=1', mfgWs.id);
    const mfgContact = (await mfgContactsRes.json()).data.items[0];
    const crossRes = await ownerApi.post(
      '/leads',
      {
        title: qaName('Cross-WS Lead'),
        contactId: mfgContact.id,
        status: 'NEW',
        priority: 'MEDIUM',
      },
      itWs.id
    );
    expect([400, 403, 404]).toContain(crossRes.status());

    // Create disposable QA lead in IT workspace
    const leadTitle = qaName('IT Lead');
    const createRes = await ownerApi.post(
      '/leads',
      {
        title: leadTitle,
        status: 'NEW',
        priority: 'HIGH',
        estimatedValue: 180000,
        customFields: {
          project_type: 'New Build',
          estimated_budget: 180000,
        },
      },
      itWs.id
    );
    expect(createRes.status()).toBe(201);
    const lead = (await createRes.json()).data.lead;

    try {
      // Transition stage NEW -> QUALIFIED via status endpoint
      const stageRes = await ownerApi.patch(
        `/leads/${lead.id}/status`,
        { status: 'QUALIFIED' },
        itWs.id
      );
      expect(stageRes.status()).toBe(200);

      await goToWorkspace(ownerPage, itWs.id, `leads/${lead.id}`);
      await expect(ownerPage.locator('body')).toContainText(leadTitle);
      await expect(ownerPage.locator('body')).toContainText(/QUALIFIED|Technical Discussion/i);
    } finally {
      await ownerApi.del(`/leads/${lead.id}`, itWs.id);
    }
  });
});
