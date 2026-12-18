import { env } from '../../src/config/env.js';

export const DEMO_WORKSPACE_SLUGS = Object.freeze([
  'demo-it-services',
  'demo-manufacturing',
  'demo-consultancy',
  'demo-real-estate',
]);

export const DEMO_USER_EMAILS = Object.freeze({
  owner: 'owner@taruna-demo.test',
  manager: 'manager@taruna-demo.test',
  sales: 'sales@taruna-demo.test',
  member: 'member@taruna-demo.test',
});

export function parseDatabaseTarget(databaseUrl = env.DATABASE_URL) {
  try {
    const parsed = new URL(databaseUrl);
    return {
      host: parsed.hostname || 'unknown',
      port: parsed.port || '5432',
      database: (parsed.pathname || '').replace(/^\//, '') || 'unknown',
    };
  } catch {
    return { host: 'invalid', port: 'invalid', database: 'invalid' };
  }
}

export function assertSafeSeedEnvironment({
  mode = 'seed',
  nodeEnv = env.NODE_ENV,
  isProd = env.isProd,
  allowDemoSeed = process.env.ALLOW_DEMO_SEED,
  allowDemoReset = process.env.ALLOW_DEMO_RESET,
  databaseUrl = env.DATABASE_URL,
  argv = process.argv,
  demoPassword = process.env.DEMO_SEED_PASSWORD,
} = {}) {
  if (nodeEnv === 'production' || isProd) {
    throw new Error('SAFETY BLOCK: Demo data seeding is strictly forbidden in production.');
  }

  if (String(allowDemoSeed).toLowerCase() !== 'true') {
    throw new Error(
      'SAFETY BLOCK: Set ALLOW_DEMO_SEED=true in your environment before running the demo seeder.'
    );
  }

  const target = parseDatabaseTarget(databaseUrl);
  if (!target.database || target.database === 'invalid' || target.database === 'unknown') {
    throw new Error('SAFETY BLOCK: Ambiguous or invalid DATABASE_URL target.');
  }

  const lowerDb = target.database.toLowerCase();
  if (
    lowerDb.includes('prod') ||
    lowerDb.includes('production') ||
    lowerDb.includes('live')
  ) {
    throw new Error(
      `SAFETY BLOCK: Refusing to run against database "${target.database}" (looks like production/live).`
    );
  }

  if (mode === 'seed') {
    if (!argv.includes('--confirm')) {
      throw new Error('SAFETY BLOCK: Seed requires explicit --confirm argument.');
    }
    if (!demoPassword || String(demoPassword).length < 8) {
      throw new Error(
        'SAFETY BLOCK: DEMO_SEED_PASSWORD environment variable (min 8 chars) is required.'
      );
    }
  }

  if (mode === 'reset') {
    if (!argv.includes('--confirm-reset')) {
      throw new Error('SAFETY BLOCK: Reset requires explicit --confirm-reset argument.');
    }
    if (String(allowDemoReset).toLowerCase() !== 'true') {
      throw new Error(
        'SAFETY BLOCK: Reset requires ALLOW_DEMO_RESET=true in your environment.'
      );
    }
  }

  return { target, environment: nodeEnv };
}

export function daysAgo(days, hour = 10, minute = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hour, minute, 0, 0);
  return d;
}

export function daysFromNow(days, hour = 11, minute = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hour, minute, 0, 0);
  return d;
}

export function todayAt(hour = 14, minute = 0) {
  const d = new Date();
  d.setUTCHours(hour, minute, 0, 0);
  return d;
}

export function isoDateOnly(date) {
  return date.toISOString().slice(0, 10);
}

export function createStatsTracker() {
  const perWorkspace = new Map();
  const totals = { created: 0, reused: 0, skipped: 0, failed: 0 };

  const ensureWs = (slug, name) => {
    if (!perWorkspace.has(slug)) {
      perWorkspace.set(slug, {
        slug,
        name,
        users: 0,
        contacts: 0,
        leads: 0,
        activities: 0,
        tasks: 0,
        quotations: 0,
        quotationTemplates: 0,
        conversations: 0,
        messages: 0,
        workflows: 0,
        executions: 0,
        reports: 0,
      });
    }
    return perWorkspace.get(slug);
  };

  return {
    ensureWs,
    record(slug, name, bucket, outcome = 'created', count = 1) {
      const ws = ensureWs(slug, name);
      if (bucket && typeof ws[bucket] === 'number') {
        ws[bucket] += count;
      }
      if (outcome in totals) {
        totals[outcome] += count;
      }
    },
    getSummary() {
      return {
        workspaces: Array.from(perWorkspace.values()),
        totals,
      };
    },
  };
}
