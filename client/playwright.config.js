import { defineConfig } from '@playwright/test';

const useIsolated = String(process.env.E2E_USE_ISOLATED_SERVERS || '').toLowerCase() === 'true';
const baseURL = process.env.E2E_BASE_URL || (useIsolated ? 'http://localhost:5174' : 'http://localhost:5173');
const apiBaseUrl = process.env.E2E_API_BASE_URL || (useIsolated ? 'http://localhost:5050/api' : 'http://localhost:5000/api');
const serverPort = new URL(apiBaseUrl).port || '5000';
const clientPort = new URL(baseURL).port || '5173';

export default defineConfig({
  testDir: './e2e/tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  outputDir: './e2e/reports/artifacts',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'e2e/reports/html', open: 'never' }],
    ['junit', { outputFile: 'e2e/reports/junit.xml' }],
    ['json', { outputFile: 'e2e/reports/results.json' }],
  ],
  globalSetup: './e2e/globalSetup.js',
  use: {
    baseURL,
    viewport: { width: 1366, height: 860 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 12_000,
  },
  webServer: [
    {
      command: 'npm --prefix ../server run start',
      url: `http://127.0.0.1:${serverPort}/api/health`,
      reuseExistingServer: !useIsolated,
      timeout: 30_000,
      env: {
        ...process.env,
        PORT: serverPort,
        CLIENT_URL: baseURL,
        APP_BASE_URL: baseURL,
      },
    },
    {
      command: `npx vite --port ${clientPort} --strictPort --bypass-lock`,
      url: baseURL,
      reuseExistingServer: !useIsolated,
      timeout: 30_000,
      env: {
        ...process.env,
        VITE_API_BASE_URL: apiBaseUrl,
      },
    },
  ],
});
