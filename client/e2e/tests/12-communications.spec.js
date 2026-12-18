import { expect, test } from '../fixtures/e2e.fixture.js';
import { qaName } from '../helpers/safety.js';
import { goToWorkspace } from '../helpers/workspace.js';

test.describe('12 — Unified Communication Hub & Adapters', () => {
  test('renders 3-panel Communications Hub, channel settings with masked secrets, and adds internal note', async ({
    ownerPage,
    ownerApi,
    demoWorkspaces,
    cfg,
  }) => {
    const itWs = demoWorkspaces.IT;

    await goToWorkspace(ownerPage, itWs.id, 'communications');
    await expect(ownerPage.locator('body')).toContainText(/Communications|Customer Context/i);

    await goToWorkspace(ownerPage, itWs.id, 'communications/settings');
    await expect(ownerPage.locator('body')).toContainText(/Connected Channels|Communication Templates/i);

    // Verify API never leaks raw secrets
    const chRes = await ownerApi.get('/communications/channels', itWs.id);
    expect(chRes.status()).toBe(200);
    const channels = (await chRes.json()).data.channels || [];
    for (const ch of channels) {
      expect(ch).not.toHaveProperty('encryptedSecrets');
      expect(ch).not.toHaveProperty('smtpPass');
      expect(ch).not.toHaveProperty('accessToken');
    }

    if (!cfg.allowWrites) {
      test.skip(true, 'BLOCKED: E2E_ALLOW_WRITES is false');
      return;
    }

    const convRes = await ownerApi.get('/communications/conversations?limit=1', itWs.id);
    expect(convRes.status()).toBe(200);
    const conv = (await convRes.json()).data.items?.[0];
    if (conv) {
      const noteRes = await ownerApi.post(
        `/communications/conversations/${conv.id}/notes`,
        { body: qaName('Internal Note verified by Playwright') },
        itWs.id
      );
      expect(noteRes.status()).toBe(201);
      expect((await noteRes.json()).data.message.direction).toBe('INTERNAL_NOTE');
    }
  });

  test('Live External Email & WhatsApp sends (blocked unless explicitly enabled)', async ({ cfg }) => {
    if (!cfg.allowExternalEmail && !cfg.allowWhatsApp) {
      test.skip(
        true,
        'BLOCKED: E2E_ALLOW_EXTERNAL_EMAIL and E2E_ALLOW_WHATSAPP are false; inbound IMAP sync unavailable (webhook-based).'
      );
    }
  });
});
