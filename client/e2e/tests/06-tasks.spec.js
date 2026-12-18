import { expect, test } from '../fixtures/e2e.fixture.js';
import { qaName } from '../helpers/safety.js';
import { goToWorkspace } from '../helpers/workspace.js';

test.describe('06 — Tasks, Calendar & Notifications', () => {
  test('renders seeded tasks, calendar views, notifications, and creates/completes QA task', async ({
    ownerPage,
    ownerApi,
    demoWorkspaces,
    cfg,
  }) => {
    const itWs = demoWorkspaces.IT;

    await goToWorkspace(ownerPage, itWs.id, 'tasks');
    await expect(ownerPage.locator('body')).toContainText(/Completed Follow-up|Overdue Follow-up/i);

    await goToWorkspace(ownerPage, itWs.id, 'calendar');
    await expect(ownerPage.locator('body')).toContainText(/Calendar|Month|Week/i);

    await goToWorkspace(ownerPage, itWs.id, 'notifications');
    await expect(ownerPage.locator('body')).toContainText(/Notifications/i);

    if (!cfg.allowWrites) {
      test.skip(true, 'BLOCKED: E2E_ALLOW_WRITES is false');
      return;
    }

    const title = qaName('Follow-up Task');
    const dueAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const createRes = await ownerApi.post(
      '/tasks',
      {
        title,
        taskType: 'FOLLOW_UP',
        priority: 'HIGH',
        dueAt,
      },
      itWs.id
    );
    expect(createRes.status()).toBe(201);
    const task = (await createRes.json()).data.task;

    try {
      const completeRes = await ownerApi.post(
        `/tasks/${task.id}/complete`,
        { completionNote: 'E2E QA verified completion note' },
        itWs.id
      );
      expect(completeRes.status()).toBe(200);
      const completed = (await completeRes.json()).data.task;
      expect(completed.status).toBe('COMPLETED');

      await goToWorkspace(ownerPage, itWs.id, `tasks/${task.id}`);
      await expect(ownerPage.locator('body')).toContainText(title);
      await expect(ownerPage.locator('body')).toContainText('E2E QA verified completion note');
    } finally {
      await ownerApi.del(`/tasks/${task.id}`, itWs.id);
    }
  });
});
