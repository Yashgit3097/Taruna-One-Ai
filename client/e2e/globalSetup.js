import fs from 'node:fs';
import path from 'node:path';
import { request } from '@playwright/test';
import { assertSafeE2EEnvironment, DEMO_SLUGS } from './helpers/safety.js';

export const AUTH_STATE_DIR = path.resolve('e2e/reports');

export function getAuthStatePath(role) {
  return path.join(AUTH_STATE_DIR, `.auth-${role}.json`);
}

export default async function globalSetup() {
  const cfg = assertSafeE2EEnvironment();
  fs.mkdirSync(AUTH_STATE_DIR, { recursive: true });

  // Verify backend health once
  const healthCtx = await request.newContext({ baseURL: cfg.apiBaseUrl });
  try {
    const health = await healthCtx.get(`${cfg.apiBaseUrl}/health`);
    if (!health.ok()) {
      throw new Error(`Backend health check failed (${health.status()}) at ${cfg.apiBaseUrl}/health`);
    }
    const healthJson = await health.json();
    if (healthJson?.data?.database !== 'connected') {
      throw new Error('Backend database is not connected.');
    }
  } finally {
    await healthCtx.dispose();
  }

  // Authenticate each demo role ONCE and persist Playwright storageState to avoid rate limits
  for (const role of ['owner', 'manager', 'member']) {
    const account = cfg.accounts[role];
    if (!account?.email || !account?.password) continue;

    const statePath = getAuthStatePath(role);
    if (fs.existsSync(statePath)) {
      const checkCtx = await request.newContext({
        baseURL: cfg.apiBaseUrl,
        storageState: statePath,
        extraHTTPHeaders: { Origin: cfg.baseUrl },
      });
      const me = await checkCtx.get(`${cfg.apiBaseUrl}/auth/me`).catch(() => null);
      await checkCtx.dispose();
      if (me?.ok()) continue;
    }

    const ctx = await request.newContext({
      baseURL: cfg.apiBaseUrl,
      extraHTTPHeaders: { Origin: cfg.baseUrl },
    });
    try {
      const loginRes = await ctx.post(`${cfg.apiBaseUrl}/auth/login`, {
        data: { email: account.email, password: account.password },
      });
      if (!loginRes.ok()) {
        throw new Error(
          `Demo ${role} login failed (${loginRes.status()}). Verify seeded demo accounts exist.`
        );
      }

      if (role === 'owner') {
        const wsRes = await ctx.get(`${cfg.apiBaseUrl}/workspaces`);
        if (!wsRes.ok()) {
          throw new Error(`Failed to fetch workspaces (${wsRes.status()})`);
        }
        const wsJson = await wsRes.json();
        const list = wsJson?.data?.workspaces || wsJson?.data || [];
        const slugs = new Set(list.map((w) => w.slug));
        for (const requiredSlug of Object.values(DEMO_SLUGS)) {
          if (!slugs.has(requiredSlug)) {
            throw new Error(
              `Required demo workspace "${requiredSlug}" not found. Run server demo seeder first.`
            );
          }
        }
      }

      await ctx.storageState({ path: getAuthStatePath(role) });
    } finally {
      await ctx.dispose();
    }
  }
}
