import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { db, pool } from '../src/database/db.js';
import { users, workspaces } from '../src/database/schema/index.js';
import { assertSafeSeedEnvironment } from '../scripts/demoData/seedHelpers.js';
import { resetDemoSeed, runDemoSeed, verifyDemoSeed } from '../scripts/seed-demo-data.js';

const runId = `dseed_${Date.now().toString(36)}`;

describe('Demo Data Seeding System', () => {
  let realUserEmail;
  let realUserId;
  let realWorkspaceId;

  before(async () => {
    // Create a real non-demo workspace & user to prove seed & reset never touch real data
    const agent = request.agent(app);
    realUserEmail = `real.${runId}@company.local`;
    const reg = await agent.post('/api/auth/register').send({
      name: 'Real User',
      email: realUserEmail,
      password: 'Password123!',
    });
    assert.equal(reg.status, 201);
    realUserId = reg.body.data.user.id;

    const wsRes = await agent.post('/api/workspaces').send({
      name: `Real Workspace ${runId}`,
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
    assert.equal(wsRes.status, 201);
    realWorkspaceId = wsRes.body.data.workspace.id;
  });

  after(async () => {
    try {
      // Ensure demo workspaces are cleaned up after test run
      await resetDemoSeed({
        nodeEnv: 'test',
        isProd: false,
        allowDemoSeed: 'true',
        allowDemoReset: 'true',
        argv: ['node', 'seed-demo-data.js', '--confirm-reset'],
        quiet: true,
      });
      if (realWorkspaceId) {
        await db.delete(workspaces).where(eq(workspaces.id, realWorkspaceId));
      }
      if (realUserId) {
        await db.delete(users).where(eq(users.id, realUserId));
      }
    } finally {
      await pool.end();
    }
  });

  it('enforces production guard, enable flags, confirmation args, and database target safety', () => {
    assert.throws(
      () =>
        assertSafeSeedEnvironment({
          mode: 'seed',
          nodeEnv: 'production',
          isProd: true,
          allowDemoSeed: 'true',
          argv: ['node', 'seed', '--confirm'],
          demoPassword: 'DemoPassword123!',
        }),
      /forbidden in production/
    );

    assert.throws(
      () =>
        assertSafeSeedEnvironment({
          mode: 'seed',
          nodeEnv: 'development',
          isProd: false,
          allowDemoSeed: 'false',
          argv: ['node', 'seed', '--confirm'],
          demoPassword: 'DemoPassword123!',
        }),
      /ALLOW_DEMO_SEED=true/
    );

    assert.throws(
      () =>
        assertSafeSeedEnvironment({
          mode: 'seed',
          nodeEnv: 'development',
          isProd: false,
          allowDemoSeed: 'true',
          argv: ['node', 'seed'],
          demoPassword: 'DemoPassword123!',
        }),
      /--confirm/
    );

    assert.throws(
      () =>
        assertSafeSeedEnvironment({
          mode: 'seed',
          nodeEnv: 'development',
          isProd: false,
          allowDemoSeed: 'true',
          databaseUrl: 'postgresql://postgres:pass@localhost:5432/taruna_production',
          argv: ['node', 'seed', '--confirm'],
          demoPassword: 'DemoPassword123!',
        }),
      /looks like production/
    );

    assert.throws(
      () =>
        assertSafeSeedEnvironment({
          mode: 'reset',
          nodeEnv: 'development',
          isProd: false,
          allowDemoSeed: 'true',
          allowDemoReset: 'false',
          argv: ['node', 'seed', '--confirm-reset'],
        }),
      /ALLOW_DEMO_RESET=true/
    );
  });

  it('seeds all 4 industry workspaces idempotently, verifies FK integrity, and safely resets only demo data', async () => {
    const seedOpts = {
      nodeEnv: 'test',
      isProd: false,
      allowDemoSeed: 'true',
      argv: ['node', 'seed-demo-data.js', '--confirm'],
      password: 'DemoSeedPassword123!',
      quiet: true,
    };

    // First run
    const first = await runDemoSeed(seedOpts);
    assert.equal(first.summary.workspaces.length, 4);
    assert.equal(first.summary.totals.created > 0, true);
    assert.equal(first.summary.totals.failed, 0);

    // Second run must be idempotent (zero new records created)
    const second = await runDemoSeed(seedOpts);
    assert.equal(second.summary.totals.created, 0);
    assert.equal(second.summary.totals.reused > 0, true);

    // Verify foreign keys, workspace isolation, safe-mode workflows, and mocked channels
    const verification = await verifyDemoSeed({
      nodeEnv: 'test',
      isProd: false,
      allowDemoSeed: 'true',
      argv: ['node', 'seed-demo-data.js', '--verify'],
      quiet: true,
    });
    assert.equal(verification.ok, true);
    assert.equal(verification.issues.length, 0);
    assert.equal(verification.report.length, 4);
    for (const row of verification.report) {
      assert.equal(row.contacts, 20);
      assert.equal(row.leads, 26);
      assert.equal(row.tasks, 30);
      assert.equal(row.quotations, 14);
      assert.equal(row.conversations, 8);
      assert.equal(row.messages, 24);
    }

    // Reset removes ONLY the 4 demo workspaces & demo users, leaving real workspace & real user intact
    const resetRes = await resetDemoSeed({
      nodeEnv: 'test',
      isProd: false,
      allowDemoSeed: 'true',
      allowDemoReset: 'true',
      argv: ['node', 'seed-demo-data.js', '--confirm-reset'],
      quiet: true,
    });
    assert.equal(resetRes.removedSlugs.length, 4);

    const [realWsStillExists] = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, realWorkspaceId));
    assert.equal(Boolean(realWsStillExists), true);

    const [realUserStillExists] = await db
      .select()
      .from(users)
      .where(eq(users.id, realUserId));
    assert.equal(Boolean(realUserStillExists), true);
  });
});
