# GEMINI.md --- TARUNA ONE AI General Project Instructions

This file contains the permanent project context, coding rules,
architecture constraints and collaboration instructions for TARUNA ONE
AI. Read and follow it before making any code changes.

The owner will provide a separate task prompt for each development
phase. The task prompt defines what to build now. This file defines how
the project must be built.

------------------------------------------------------------------------

## 1. Product overview

**Product:** TARUNA ONE AI\
**Company:** Taruna Technology\
**Positioning:** A business-first AI workspace that helps small
businesses capture enquiries, organize customer information, prepare
document drafts, schedule follow-ups and automate repetitive
administrative work.

The product must not be treated as a generic chatbot or a ChatGPT clone.
Its value is connecting authorized business information with useful,
permission-controlled workflows.

### Long-term product areas

-   User accounts and business workspaces
-   Workspace members, roles and permissions
-   Contacts and leads
-   Tasks and follow-ups
-   AI assistant connected to authorized workspace data
-   Quotation and proposal drafting
-   Basic workflow automation
-   Email and official WhatsApp Business integrations
-   Dashboard, reports and activity history
-   Subscription and AI usage management
-   Personal productivity features only in a later release

Build only the phase explicitly requested by the product owner. Do not
implement future modules early.

## 2. Mandatory technology stack

Use the PERN stack:

-   PostgreSQL
-   Express.js
-   React
-   Node.js
-   Drizzle ORM
-   Vite

Use **JavaScript and JSX only**.

### Strictly prohibited

-   TypeScript (`.ts`, `.tsx`)
-   MongoDB or Mongoose
-   Prisma
-   Next.js
-   NestJS
-   Firebase as the application database or authentication provider
-   Unrequested microservices
-   Access tokens stored in localStorage or sessionStorage
-   Secrets or database credentials hardcoded in source files

All frontend source files must use `.js` or `.jsx`. All backend source
files must use `.js`. Use JSDoc comments where helpful instead of
TypeScript.

## 3. Mandatory repository structure

Preserve the existing project structure. Do not rename, flatten, remove
or reorganize the folders below. Add files only inside the appropriate
folders. If a genuinely necessary new folder is added, explain why
before or when adding it.

### Client

``` text
client/
├── public/
├── src/
│   ├── app/
│   ├── api/
│   │   └── apiClient.js
│   ├── providers/
│   │   └── queryClient.js
│   ├── assets/
│   ├── components/
│   │   ├── common/
│   │   ├── ui/
│   │   ├── layout/
│   │   └── feedback/
│   ├── config/
│   │   └── env.js
│   ├── features/
│   │   ├── auth/
│   │   │   ├── pages/
│   │   │   ├── modules/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── services/
│   │   │   ├── types/
│   │   │   ├── validators/
│   │   │   └── utils/
│   │   └── dashboard/
│   │       ├── pages/
│   │       ├── modules/
│   │       ├── components/
│   │       ├── hooks/
│   │       ├── services/
│   │       ├── types/
│   │       ├── validators/
│   │       └── utils/
│   ├── hooks/
│   ├── stores/
│   ├── types/
│   ├── utils/
│   ├── constants/
│   ├── router/
│   │   └── index.jsx
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── .env
├── .env.example
├── package.json
├── jsconfig.json
└── vite.config.js
```

### Server

``` text
server/
├── src/
│   ├── config/
│   │   ├── env.js
│   │   └── cors.js
│   ├── common/
│   │   ├── auth/
│   │   ├── middleware/
│   │   ├── logger/
│   │   ├── errors/
│   │   └── utils/
│   ├── database/
│   │   ├── schema/
│   │   ├── relations/
│   │   ├── db.js
│   │   ├── migrate.js
│   │   └── seed.js
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── controllers/
│   │   │   ├── services/
│   │   │   ├── repositories/
│   │   │   ├── routes/
│   │   │   ├── validators/
│   │   │   ├── dto/
│   │   │   ├── mappers/
│   │   │   ├── types/
│   │   │   ├── middleware/
│   │   │   └── utils/
│   │   ├── users/
│   │   │   ├── controllers/
│   │   │   ├── services/
│   │   │   ├── repositories/
│   │   │   ├── routes/
│   │   │   ├── validators/
│   │   │   ├── dto/
│   │   │   ├── mappers/
│   │   │   ├── types/
│   │   │   ├── middleware/
│   │   │   └── utils/
│   │   └── workspaces/
│   │       ├── controllers/
│   │       ├── services/
│   │       ├── repositories/
│   │       ├── routes/
│   │       ├── validators/
│   │       ├── dto/
│   │       ├── mappers/
│   │       ├── types/
│   │       ├── middleware/
│   │       └── utils/
│   ├── app.js
│   └── server.js
├── drizzle/
│   └── migrations/
├── drizzle.config.js
├── .env
├── .env.example
├── package.json
└── jsconfig.json
```

The supplied structure is the architectural baseline. A phase may add an
appropriate feature/module folder when necessary, but must preserve all
existing folders.

## 4. Local PostgreSQL development configuration

Use these values for local development only:

-   Host: `localhost`
-   Port: `5432`
-   Username: `postgres`
-   Password: `123456`
-   Database: `taruna_one_ai`

Expected server connection string:

``` env
DATABASE_URL=postgresql://postgres:123456@localhost:5432/taruna_one_ai
```

Keep real credentials in `server/.env`, never in source code. Create
`.env.example` with placeholders. Ensure `.env` is ignored by Git.

The database password is not an application user's password, JWT secret,
session secret or production credential. Never expose it to the
frontend. If the database does not exist, give the product owner the
exact command needed to create it and report the connection result. Do
not claim a database connection works until it has been tested.

## 5. Environment configuration

Maintain separate client and server environment files.

Client example:

``` env
VITE_API_BASE_URL=http://localhost:5000/api
```

Server configuration should include, as needed:

``` env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173
DATABASE_URL=postgresql://postgres:123456@localhost:5432/taruna_one_ai
APP_BASE_URL=http://localhost:5173
```

Add required authentication/session secrets when the relevant phase
implements authentication. Generate strong random secrets; never reuse
the database password.

Centralize environment parsing in `client/src/config/env.js` and
`server/src/config/env.js`. Frontend variables must use the `VITE_`
prefix and must never contain secrets.

## 6. Architecture and coding standards

### Backend

Use a modular monolith. Do not introduce microservices unless explicitly
approved.

Follow this request flow:

`Route → Middleware → Controller → Service → Repository → Drizzle/PostgreSQL`

Responsibilities: - Routes define endpoints and middleware. -
Controllers handle HTTP request/response only. - Services contain
business rules and coordinate transactions. - Repositories contain
database queries. - Validators validate request input. - DTOs/mappers
shape safe API responses. - Middleware handles authentication,
authorization and common request concerns. - Common folders hold shared
errors, logging, utilities and middleware.

Do not put database queries in controllers. Do not put business logic in
route files. Use async/await, centralized error handling and consistent
response formats.

### Frontend

-   Keep feature-specific code inside its feature folder.
-   Use shared components from `components/ui`, `components/common`,
    `components/layout` and `components/feedback`.
-   Keep API calls in feature services or the shared API client.
-   Use the shared `apiClient.js`; do not create unrelated HTTP clients
    in components.
-   Use TanStack React Query for server state.
-   Use React Router for routing.
-   Keep global state minimal and purposeful.
-   Do not duplicate server data in global stores.
-   Keep forms accessible and validated.
-   Keep components focused and reusable.

## 7. Security rules

Security is mandatory, not a final polish task.

-   Validate all inputs on the server.
-   Hash passwords with a suitable password-hashing algorithm.
-   Use secure HTTP-only cookies for authentication.
-   Never store authentication tokens in localStorage/sessionStorage.
-   Configure CORS for the exact frontend origin.
-   Do not use wildcard CORS with credentials.
-   Use Helmet and appropriate rate limiting.
-   Never return password hashes, raw reset tokens, raw invitation
    tokens or secrets.
-   Enforce authorization on the backend, not only by hiding UI
    controls.
-   For workspace-scoped resources, verify the authenticated user's
    membership and permission on every request.
-   Never trust a workspace ID, role, owner ID or permission supplied by
    the browser.
-   Use database foreign keys, unique constraints and transactions for
    integrity.
-   Avoid logging passwords, tokens, secrets or unnecessary sensitive
    data.
-   Use generic public authentication responses where account
    enumeration is a risk.
-   Use safe error messages and do not expose production stack traces.

## 8. UI/UX direction

Build a clean, professional B2B SaaS interface.

-   Minimal, modern and practical.
-   Consistent typography, spacing, radii and component styles.
-   Responsive on desktop, tablet and mobile browsers.
-   Clear navigation and page hierarchy.
-   Accessible labels, focus states and keyboard navigation.
-   Avoid unnecessary gradients, visual clutter and excessive cards.
-   Preserve the existing theme and working UI if the repository already
    contains one.
-   Do not redesign unrelated screens without approval.

Every page and form must include appropriate loading, empty, success and
error states. Prevent duplicate form submissions and show useful
validation messages.

## 9. Database and Drizzle rules

-   Define Drizzle schemas in `server/src/database/schema/`.
-   Define relations in `server/src/database/relations/`.
-   Keep database connection setup in `server/src/database/db.js`.
-   Keep migration configuration in `server/drizzle.config.js`.
-   Keep generated SQL migrations in `server/drizzle/migrations/`.
-   Keep seed logic in `server/src/database/seed.js`.
-   Use committed migrations as the repeatable schema history.
-   Do not rely on an untracked local-only schema push as the final
    migration workflow.
-   Use proper foreign keys, indexes, unique constraints, timestamps and
    delete behaviour.
-   Use transactions whenever multiple writes must succeed or fail
    together.
-   Make development seed scripts repeatable and safe.

## 10. API conventions

-   Prefix application APIs with `/api`.
-   Use appropriate HTTP methods and status codes.
-   Validate path parameters, query parameters and request bodies.
-   Use consistent JSON response shapes.
-   Paginate list endpoints when appropriate.
-   Return only fields the current user is allowed to see.
-   Keep endpoint names and response conventions consistent across
    phases.
-   Add a health endpoint where appropriate.

## 11. Phase-by-phase collaboration rules

The product owner will build TARUNA ONE AI one phase at a time.

For every phase:

1.  Read this `GEMINI.md` first.
2.  Read the separate phase prompt carefully.
3.  Inspect the current repository before changing files.
4.  Understand existing code and preserve working implementation.
5.  Identify conflicts, missing prerequisites and destructive risks.
6.  Implement only the phase requested.
7.  Do not silently add features from later phases.
8.  Work in small steps and verify each step.
9.  Run relevant tests and builds; report actual results only.
10. Fix issues before declaring a step complete.
11. Keep documentation and environment examples updated.
12. Stop at the phase boundary and wait for product-owner review.

After each meaningful implementation step, report: - What was
implemented. - Files created or modified. - Database/migration
changes. - Commands executed. - Tests actually run and their results. -
Known issues or incomplete work. - The exact next step.

Do not claim something is complete merely because code was generated.
Verify it.

## 12. Change management

-   Do not delete or overwrite existing working files without
    inspection.
-   Do not replace project configuration blindly.
-   Do not install unnecessary packages.
-   Explain major dependency choices.
-   Do not change the stack or folder structure.
-   If a requirement is ambiguous and materially affects architecture or
    data, ask the product owner before making an irreversible decision.
-   If a requested feature conflicts with this file, explain the
    conflict and wait for clarification rather than silently choosing.
-   Keep code readable and maintainable; avoid overengineering.

## 13. Final rule

**The phase-specific prompt defines WHAT to build now. This `GEMINI.md`
defines HOW to build it throughout the project.**

Always obey both. Build only the requested phase, verify it, provide a
truthful implementation report and wait for approval before starting the
next phase.
