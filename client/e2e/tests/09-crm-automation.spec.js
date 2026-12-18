import { expect, test } from '../fixtures/e2e.fixture.js';
import { goToWorkspace } from '../helpers/workspace.js';

test.describe('09 — CRM Follow-up Intelligence & Automation Rules', () => {
  test('verifies Follow-up Inbox, lead priority scoring, and automation rules', async ({
    ownerPage,
    ownerApi,
    demoWorkspaces,
  }) => {
    const itWs = demoWorkspaces.IT;

    await goToWorkspace(ownerPage, itWs.id, 'follow-ups');
    await expect(ownerPage.locator('body')).toContainText(/Follow-up|Overdue|Today/i);

    const intelRes = await ownerApi.get('/crm/follow-ups/intelligence', itWs.id);
    expect(intelRes.status()).toBe(200);
    const intel = (await intelRes.json()).data;
    expect(intel).toBeTruthy();

    const rulesRes = await ownerApi.get('/workspace/automation-rules', itWs.id);
    expect(rulesRes.status()).toBe(200);
    const rules = (await rulesRes.json()).data.rules || (await rulesRes.json()).data.items || [];
    expect(rules.length).toBeGreaterThanOrEqual(1);
    // Safe mode check: seeded demo rules must remain inactive
    for (const r of rules) {
      if (String(r.name || '').startsWith('[Demo]')) {
        expect(r.isActive).toBe(false);
      }
    }
  });
});
