import fs from 'node:fs';
import { test as base } from '@playwright/test';
import { getAuthStatePath } from '../globalSetup.js';
import { createAuthenticatedApi } from '../helpers/api.js';
import { loginViaUi } from '../helpers/login.js';
import { getE2EConfig, getRunId } from '../helpers/safety.js';

export const test = base.extend({
  cfg: async (_fixtures, provide) => {
    await provide(getE2EConfig());
  },
  runId: async (_fixtures, provide) => {
    await provide(getRunId());
  },
  ownerApi: async (_fixtures, provide) => {
    const api = await createAuthenticatedApi('owner');
    await provide(api);
    await api.dispose();
  },
  memberApi: async (_fixtures, provide) => {
    const api = await createAuthenticatedApi('member');
    await provide(api);
    await api.dispose();
  },
  managerApi: async (_fixtures, provide) => {
    const api = await createAuthenticatedApi('manager');
    await provide(api);
    await api.dispose();
  },
  demoWorkspaces: async ({ ownerApi }, provide) => {
    const map = await ownerApi.resolveDemoWorkspaces();
    await provide(map);
  },
  ownerPage: async ({ browser }, provide) => {
    const statePath = getAuthStatePath('owner');
    const context = await browser.newContext({
      baseURL: getE2EConfig().baseUrl,
      storageState: fs.existsSync(statePath) ? statePath : undefined,
    });
    const page = await context.newPage();
    if (!fs.existsSync(statePath)) {
      await loginViaUi(page, 'owner');
    }
    await provide(page);
    await context.close();
  },
});

export { expect } from '@playwright/test';
