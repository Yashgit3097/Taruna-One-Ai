import crypto from 'node:crypto';

const RUN_ID = process.env.E2E_RUN_ID || `E2E-QA-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

export const DEMO_SLUGS = Object.freeze({
  IT: 'demo-it-services',
  MANUFACTURING: 'demo-manufacturing',
  CONSULTANCY: 'demo-consultancy',
  REAL_ESTATE: 'demo-real-estate',
});

export function getE2EConfig() {
  return {
    enabled: String(process.env.E2E_TESTS_ENABLED || '').toLowerCase() === 'true',
    allowWrites: String(process.env.E2E_ALLOW_WRITES || '').toLowerCase() === 'true',
    allowExternalEmail: String(process.env.E2E_ALLOW_EXTERNAL_EMAIL || 'false').toLowerCase() === 'true',
    allowWhatsApp: String(process.env.E2E_ALLOW_WHATSAPP || 'false').toLowerCase() === 'true',
    allowNonLocal: String(process.env.E2E_ALLOW_NONLOCAL || 'false').toLowerCase() === 'true',
    baseUrl: (process.env.E2E_BASE_URL || 'http://localhost:5173').replace(/\/$/, ''),
    apiBaseUrl: (process.env.E2E_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, ''),
    accounts: {
      owner: {
        email: process.env.E2E_OWNER_EMAIL || 'owner@taruna-demo.test',
        password: process.env.E2E_OWNER_PASSWORD || process.env.DEMO_SEED_PASSWORD || '',
      },
      manager: {
        email: process.env.E2E_MANAGER_EMAIL || 'manager@taruna-demo.test',
        password: process.env.E2E_MANAGER_PASSWORD || process.env.DEMO_SEED_PASSWORD || '',
      },
      sales: {
        email: process.env.E2E_SALES_EMAIL || 'sales@taruna-demo.test',
        password: process.env.E2E_SALES_PASSWORD || process.env.DEMO_SEED_PASSWORD || '',
      },
      member: {
        email: process.env.E2E_MEMBER_EMAIL || 'member@taruna-demo.test',
        password: process.env.E2E_MEMBER_PASSWORD || process.env.DEMO_SEED_PASSWORD || '',
      },
    },
  };
}

export function assertSafeE2EEnvironment() {
  const cfg = getE2EConfig();
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SAFETY BLOCK: E2E tests are strictly forbidden in NODE_ENV=production.');
  }
  if (!cfg.enabled) {
    throw new Error('SAFETY BLOCK: Set E2E_TESTS_ENABLED=true before running E2E tests.');
  }
  if (!cfg.allowNonLocal) {
    const isLocalUi = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cfg.baseUrl);
    const isLocalApi = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/api$/i.test(cfg.apiBaseUrl);
    if (!isLocalUi || !isLocalApi) {
      throw new Error(
        'SAFETY BLOCK: Non-local E2E URL detected. Set E2E_ALLOW_NONLOCAL=true only if explicitly intended.'
      );
    }
  }
  if (!cfg.accounts.owner.password) {
    throw new Error(
      'SAFETY BLOCK: E2E_OWNER_PASSWORD (or DEMO_SEED_PASSWORD) is required in environment variables.'
    );
  }
  return cfg;
}

export function getRunId() {
  return RUN_ID;
}

export function qaName(label) {
  return `${RUN_ID} ${label}`;
}
