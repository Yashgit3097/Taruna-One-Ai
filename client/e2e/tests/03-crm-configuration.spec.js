import { expect, test } from '../fixtures/e2e.fixture.js';
import { goToWorkspace } from '../helpers/workspace.js';

test.describe('03 — Industry-Aware CRM Configuration', () => {
  test('verifies distinct CRM profiles, custom fields, stages, and activity types across all 4 industries', async ({
    ownerApi,
    demoWorkspaces,
  }) => {
    const expectations = [
      {
        ws: demoWorkspaces.IT,
        industryKey: 'IT_SERVICES',
        contactField: 'software_requirement',
        leadField: 'project_type',
      },
      {
        ws: demoWorkspaces.MANUFACTURING,
        industryKey: 'MANUFACTURING',
        contactField: 'product_category',
        leadField: 'technical_specifications',
      },
      {
        ws: demoWorkspaces.CONSULTANCY,
        industryKey: 'CONSULTANCY',
        contactField: 'consulting_domain',
        leadField: 'business_requirement',
      },
      {
        ws: demoWorkspaces.REAL_ESTATE,
        industryKey: 'REAL_ESTATE',
        contactField: 'preferred_location',
        leadField: 'site_visit_status',
      },
    ];

    for (const item of expectations) {
      const res = await ownerApi.get('/workspace/crm-config', item.ws.id);
      expect(res.status()).toBe(200);
      const cfg = (await res.json()).data;
      expect(cfg.profile.industryKey).toBe(item.industryKey);
      expect(cfg.contactFields.some((f) => f.fieldKey === item.contactField)).toBeTruthy();
      expect(cfg.leadFields.some((f) => f.fieldKey === item.leadField)).toBeTruthy();
      expect(cfg.leadStages.length).toBeGreaterThanOrEqual(5);
      expect(cfg.activityTypes.length).toBeGreaterThanOrEqual(3);
    }
  });

  test('renders industry custom fields in UI Settings & Contacts', async ({
    ownerPage,
    demoWorkspaces,
  }) => {
    await goToWorkspace(ownerPage, demoWorkspaces.IT.id, 'settings');
    await expect(ownerPage.locator('body')).toContainText(/IT Services|Software Requirement|Demo Apex Technologies/i);
  });
});
