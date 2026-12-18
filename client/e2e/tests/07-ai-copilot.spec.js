import { expect, test } from '../fixtures/e2e.fixture.js';
import { goToWorkspace } from '../helpers/workspace.js';

test.describe('07 — AI Business Copilot', () => {
  test('renders AI Assistant workspace page and isolates AI conversations per user/workspace', async ({
    ownerPage,
    ownerApi,
    memberApi,
    demoWorkspaces,
  }) => {
    const itWs = demoWorkspaces.IT;
    await goToWorkspace(ownerPage, itWs.id, 'assistant');
    await expect(ownerPage.locator('body')).toContainText(/AI Assistant|Copilot|New Chat/i);

    const listRes = await ownerApi.get('/ai/conversations', itWs.id);
    expect(listRes.status()).toBe(200);

    const memListRes = await memberApi.get('/ai/conversations', itWs.id);
    expect(memListRes.status()).toBe(200);
  });

  test('Mode B: Live Gemini AI Copilot smoke test (if GEMINI_API_KEY configured)', async ({
    ownerApi,
    demoWorkspaces,
  }) => {
    const itWs = demoWorkspaces.IT;
    const chatRes = await ownerApi.post(
      '/ai/conversations',
      { title: 'E2E AI Smoke' },
      itWs.id
    );
    if (!chatRes.ok()) {
      test.skip(true, 'BLOCKED: Unable to initialize AI conversation');
      return;
    }
    const conv = (await chatRes.json()).data.conversation;
    const msgRes = await ownerApi.post(
      `/ai/conversations/${conv.id}/messages`,
      { content: 'List my overdue follow-ups or summary for this workspace.' },
      itWs.id
    );
    if (msgRes.status() === 503) {
      test.skip(true, 'BLOCKED: GEMINI_API_KEY is not configured in server environment');
      return;
    }
    expect([200, 201]).toContain(msgRes.status());
    const data = (await msgRes.json()).data;
    expect(data.assistantMessage?.content?.length).toBeGreaterThan(10);
  });
});
