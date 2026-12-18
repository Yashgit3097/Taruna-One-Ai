import { expect } from '@playwright/test';
import { getE2EConfig } from './safety.js';

export async function loginViaUi(page, accountKey = 'owner') {
  const cfg = getE2EConfig();
  const account = cfg.accounts[accountKey];
  if (!account || !account.email || !account.password) {
    throw new Error(`Missing E2E credentials for "${accountKey}"`);
  }

  await page.goto('/login');
  await page.locator('input[name="email"]').fill(account.email);
  await page.locator('input[name="password"]').fill(account.password);
  await page.locator('button[type="submit"]').click();

  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 });
  await expect(page.locator('body')).not.toContainText('Sign in to your account');
}
