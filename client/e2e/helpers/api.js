import fs from 'node:fs';
import { request } from '@playwright/test';
import { getAuthStatePath } from '../globalSetup.js';
import { DEMO_SLUGS, getE2EConfig } from './safety.js';

export async function createAuthenticatedApi(accountKey = 'owner') {
  const cfg = getE2EConfig();
  const statePath = getAuthStatePath(accountKey);
  const hasState = fs.existsSync(statePath);

  const ctx = await request.newContext({
    baseURL: cfg.apiBaseUrl,
    storageState: hasState ? statePath : undefined,
    extraHTTPHeaders: {
      Origin: cfg.baseUrl,
    },
  });

  if (!hasState) {
    const account = cfg.accounts[accountKey];
    if (!account || !account.email || !account.password) {
      await ctx.dispose();
      throw new Error(`Missing E2E credentials for account "${accountKey}"`);
    }
    const loginRes = await ctx.post(`${cfg.apiBaseUrl}/auth/login`, {
      data: { email: account.email, password: account.password },
    });
    if (!loginRes.ok()) {
      const body = await loginRes.text().catch(() => '');
      await ctx.dispose();
      throw new Error(`API login failed for ${accountKey} (${loginRes.status()}): ${body}`);
    }
  }

  return {
    ctx,
    cfg,
    async get(path, workspaceId = null) {
      return ctx.get(`${cfg.apiBaseUrl}${path}`, {
        headers: workspaceId ? { 'X-Workspace-Id': workspaceId } : {},
      });
    },
    async post(path, data = {}, workspaceId = null) {
      return ctx.post(`${cfg.apiBaseUrl}${path}`, {
        data,
        headers: workspaceId ? { 'X-Workspace-Id': workspaceId } : {},
      });
    },
    async patch(path, data = {}, workspaceId = null) {
      return ctx.patch(`${cfg.apiBaseUrl}${path}`, {
        data,
        headers: workspaceId ? { 'X-Workspace-Id': workspaceId } : {},
      });
    },
    async del(path, workspaceId = null) {
      return ctx.delete(`${cfg.apiBaseUrl}${path}`, {
        headers: workspaceId ? { 'X-Workspace-Id': workspaceId } : {},
      });
    },
    async listWorkspaces() {
      const res = await ctx.get(`${cfg.apiBaseUrl}/workspaces`);
      const json = await res.json();
      return json?.data?.workspaces || json?.data || [];
    },
    async resolveDemoWorkspaces() {
      const list = await this.listWorkspaces();
      const map = {};
      for (const [k, slug] of Object.entries(DEMO_SLUGS)) {
        const found = list.find((w) => w.slug === slug);
        if (!found) throw new Error(`Demo workspace "${slug}" not found`);
        map[k] = found;
        map[slug] = found;
      }
      return map;
    },
    async dispose() {
      await ctx.dispose();
    },
  };
}
