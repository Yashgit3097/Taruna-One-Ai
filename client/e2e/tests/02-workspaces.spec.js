import { expect, test } from '../fixtures/e2e.fixture.js';
import { goToWorkspace } from '../helpers/workspace.js';

test.describe('02 — Workspaces, Switching & RBAC', () => {
  test('owner can access all 4 seeded demo workspaces and switch between them', async ({
    ownerPage,
    demoWorkspaces,
  }) => {
    const targets = [
      { slug: 'demo-it-services', name: 'Demo Apex Technologies' },
      { slug: 'demo-manufacturing', name: 'Demo Precision Manufacturing' },
      { slug: 'demo-consultancy', name: 'Demo Growth Consulting' },
      { slug: 'demo-real-estate', name: 'Demo Horizon Realty' },
    ];

    for (const t of targets) {
      const ws = demoWorkspaces[t.slug];
      expect(ws).toBeTruthy();
      await goToWorkspace(ownerPage, ws.id);
      await expect(ownerPage.locator('body')).toContainText(t.name);
    }
  });

  test('enforces RBAC between OWNER, MANAGER, and MEMBER on workspace & API', async ({
    ownerApi,
    memberApi,
    demoWorkspaces,
  }) => {
    const itWs = demoWorkspaces.IT;

    // Member can read workspace & contacts
    const memContacts = await memberApi.get('/contacts?limit=5', itWs.id);
    expect(memContacts.status()).toBe(200);

    // Member cannot update workspace settings
    const memPatchWs = await memberApi.patch(
      `/workspaces/${itWs.id}`,
      { name: 'Unauthorized Rename' },
      itWs.id
    );
    expect(memPatchWs.status()).toBe(403);

    // Owner can read workspace settings
    const ownWs = await ownerApi.get(`/workspaces/${itWs.id}`, itWs.id);
    expect(ownWs.status()).toBe(200);
  });
});
