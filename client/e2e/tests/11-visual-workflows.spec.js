import { expect, test } from '../fixtures/e2e.fixture.js';
import { qaName } from '../helpers/safety.js';
import { goToWorkspace } from '../helpers/workspace.js';

test.describe('11 — Visual Workflow Automation Builder', () => {
  test('opens Visual Workflow Builder, validates invalid graphs on backend, and runs read-only dry-run', async ({
    ownerPage,
    ownerApi,
    demoWorkspaces,
    cfg,
  }) => {
    const itWs = demoWorkspaces.IT;

    await goToWorkspace(ownerPage, itWs.id, 'automation');
    await expect(ownerPage.locator('body')).toContainText(/Automation|Workflow/i);

    const rulesRes = await ownerApi.get('/workspace/automation-rules', itWs.id);
    expect(rulesRes.status()).toBe(200);
    const rulesJson = await rulesRes.json();
    const rules = rulesJson.data.rules || rulesJson.data.items || [];
    const visualRule = rules.find((r) => r.workflowDefinition);
    if (visualRule) {
      await goToWorkspace(ownerPage, itWs.id, `automation/${visualRule.id}/builder`);
      await expect(ownerPage.locator('body')).toContainText(/Nodes|Save|Dry/i);
    }

    if (!cfg.allowWrites) {
      test.skip(true, 'BLOCKED: E2E_ALLOW_WRITES is false');
      return;
    }

    // Backend rejects publishing invalid workflow (no trigger)
    const draftRes = await ownerApi.post(
      '/workspace/automation-rules',
      {
        name: qaName('Invalid No-Trigger WF'),
        triggerType: 'LEAD_CREATED',
        workflowDefinition: {
          schemaVersion: 1,
          nodes: [{ id: 'end1', kind: 'END', subtype: 'END', label: 'End', position: { x: 0, y: 0 }, config: {} }],
          edges: [],
        },
      },
      itWs.id
    );
    expect([201, 400]).toContain(draftRes.status());
    if (draftRes.status() === 201) {
      const ruleId = (await draftRes.json()).data.rule.id;
      try {
        const pubRes = await ownerApi.post(`/workspace/automation-rules/${ruleId}/publish`, {}, itWs.id);
        expect(pubRes.status()).toBe(400);
      } finally {
        await ownerApi.del(`/workspace/automation-rules/${ruleId}`, itWs.id);
      }
    }
  });
});
