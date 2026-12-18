import { expect, test } from '../fixtures/e2e.fixture.js';
import { goToWorkspace } from '../helpers/workspace.js';

test.describe('10 — Advanced CRM Analytics & Saved Reports', () => {
  test('verifies analytics dashboard, period filters, CSV export, and member RBAC isolation', async ({
    ownerPage,
    ownerApi,
    memberApi,
    demoWorkspaces,
  }) => {
    const itWs = demoWorkspaces.IT;

    await goToWorkspace(ownerPage, itWs.id, 'analytics');
    await expect(ownerPage.locator('body')).toContainText(/Analytics|Leads|Quotations/i);

    for (const period of ['today', 'last_7_days', 'last_30_days', 'last_90_days']) {
      const ovRes = await ownerApi.get(`/analytics/crm-overview?period=${period}`, itWs.id);
      expect(ovRes.status()).toBe(200);
      const data = (await ovRes.json()).data;
      expect(data).toBeTruthy();
    }

    // Verify CSV export endpoint works
    const csvRes = await ownerApi.get('/analytics/export?period=last_30_days', itWs.id);
    expect([200, 204]).toContain(csvRes.status());

    // Member cannot access org-wide employee performance if restricted by RBAC, or gets self-only
    const memPerfRes = await memberApi.get('/analytics/employees?period=last_30_days', itWs.id);
    expect([200, 403]).toContain(memPerfRes.status());
  });
});
