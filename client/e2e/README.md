# TARUNA ONE AI — Automated E2E Testing Guide

## Prerequisites
1. Local PostgreSQL running with all Drizzle migrations applied (`cd server; npm run db:migrate`).
2. Demo workspaces & accounts seeded (`cd server; $env:ALLOW_DEMO_SEED="true"; $env:DEMO_SEED_PASSWORD="YourPassword"; npm run seed:demo`).
3. Playwright installed (`cd client; npm install; npx playwright install chromium`).

## Safety Safeguards
- Refuses to run when `NODE_ENV=production`.
- Requires `E2E_TESTS_ENABLED=true`.
- Refuses non-local URLs unless `E2E_ALLOW_NONLOCAL=true`.
- Never sends live emails (`E2E_ALLOW_EXTERNAL_EMAIL=false`) or WhatsApp (`E2E_ALLOW_WHATSAPP=false`) by default.
- Never resets or deletes seeded demo data; write tests create disposable `E2E-QA-<RUN_ID>` records and clean up only their own records.

## Running E2E Tests (PowerShell)
```powershell
cd client
$env:E2E_TESTS_ENABLED="true"
$env:E2E_ALLOW_WRITES="true"
$env:E2E_OWNER_PASSWORD="YourDemoSeedPassword"
npm run test:e2e
```

### Other Commands
- `npm run test:e2e:smoke` — Auth, workspace switching, and contacts smoke tests
- `npm run test:e2e:headed` — Visible browser debugging
- `npm run test:e2e:ui` — Playwright interactive UI mode
- `npm run test:e2e:phase5` — Quotations, automation, analytics, and visual workflows
- `npm run test:e2e:communications` — Unified Communication Hub & settings
- `npm run test:e2e:security` — Cross-workspace isolation & RBAC checks
- `npm run test:e2e:report` — Open HTML report (`client/e2e/reports/html`)
