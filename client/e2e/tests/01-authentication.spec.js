import { expect, test } from '../fixtures/e2e.fixture.js';
import { loginViaUi } from '../helpers/login.js';

test.describe('01 — Authentication & Session Security', () => {
  test('redirects unauthenticated user from protected route to /login', async ({ page }) => {
    await page.goto('/workspaces');
    await page.waitForURL(/\/login/);
    await expect(page.getByRole('heading', { name: /Sign in/i })).toBeVisible();
  });

  test('rejects invalid password with safe error message', async ({ page, cfg }) => {
    await page.goto('/login');
    await page.locator('input[name="email"]').fill(cfg.accounts.owner.email);
    await page.locator('input[name="password"]').fill('WrongPassword999!');
    await page.locator('button[type="submit"]').click();

    await expect(page.locator('form')).toContainText(/invalid|incorrect|failed/i);
    await expect(page).toHaveURL(/\/login/);
  });

  test('logs in as Demo Owner, persists session across reload, and logs out', async ({ page, cfg }) => {
    await loginViaUi(page, 'owner');
    await page.reload();
    await expect(page).not.toHaveURL(/\/login/);

    // Verify /api/auth/me returns authenticated user
    const meRes = await page.request.get(`${cfg.apiBaseUrl}/auth/me`);
    expect(meRes.ok()).toBeTruthy();

    // Logout from UI if button visible, or via API + verify protected route redirects
    const logoutBtn = page.getByRole('button', { name: /log out|sign out/i }).first();
    if (await logoutBtn.isVisible().catch(() => false)) {
      await logoutBtn.click();
      await page.waitForURL(/\/login/);
    } else {
      await page.request.post(`${cfg.apiBaseUrl}/auth/logout`);
      await page.goto('/workspaces');
      await page.waitForURL(/\/login/);
    }
  });
});
