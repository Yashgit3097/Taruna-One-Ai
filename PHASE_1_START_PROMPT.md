# TARUNA ONE AI --- Phase 1 Build Prompt

## Step 1: Inspect the repository and establish the project foundation

## Phase 1 scope: Authentication, workspace creation, employee invitations, roles and permissions

Before starting, read and follow the repository's `GEMINI.md` general
instructions. This prompt is the task-specific instruction for the first
development phase.

You are building TARUNA ONE AI using the existing PERN + Drizzle +
JavaScript project. The product owner will review your work after this
phase. Do not begin Phase 2.

------------------------------------------------------------------------

# A. Phase 1 objective

Build the secure foundation that allows a business owner to:

1.  Register and create a user account.
2.  Log in, log out and recover their password.
3.  Create a business workspace.
4.  Become the Owner of that workspace.
5.  Invite employees by email.
6.  Allow invitees to register/log in and accept invitations.
7.  Manage workspace members and their roles.
8.  Enforce workspace-level permissions on the backend.
9.  Update basic workspace settings.
10. Access only workspaces where they have valid membership.

A user account is not the same as a workspace. A user may eventually
belong to multiple workspaces. Each workspace is an isolated business
environment.

## Do not build in this phase

Do not build Contacts, Leads, lead pipelines, Tasks, Reminders,
Dashboard analytics, AI Assistant, AI tools, Documents, Quotations,
Proposals, Automations, Email/WhatsApp integrations, payment gateway,
subscription billing, departments, HR, payroll, attendance, inventory,
ERP, advanced reporting or native mobile apps.

Do not create fake screens or non-working placeholder APIs for those
future modules.

------------------------------------------------------------------------

# B. Mandatory stack and local database

Use: - PostgreSQL - Express.js - React - Node.js - Drizzle ORM - Vite -
JavaScript and JSX only

Do not use TypeScript, MongoDB, Mongoose, Prisma, Next.js, NestJS or
Firebase.

Local PostgreSQL development settings:

``` env
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=123456
DB_NAME=taruna_one_ai
DATABASE_URL=postgresql://postgres:123456@localhost:5432/taruna_one_ai
```

Put the real connection string only in `server/.env`. Add a safe
`server/.env.example`. Never expose database credentials in frontend
code. The database password is only for local PostgreSQL and must not be
reused as an application password or authentication secret.

If the database does not exist, stop and provide the exact command:

``` sql
CREATE DATABASE taruna_one_ai;
```

Do not claim the connection is successful until you have actually tested
it.

------------------------------------------------------------------------

# C. Mandatory folder structure

Follow the structure in `GEMINI.md` exactly.

Client baseline:

``` text
client/
├── public/
├── src/
│   ├── app/
│   ├── api/apiClient.js
│   ├── providers/queryClient.js
│   ├── assets/
│   ├── components/
│   │   ├── common/
│   │   ├── ui/
│   │   ├── layout/
│   │   └── feedback/
│   ├── config/env.js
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
│   ├── router/index.jsx
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── .env
├── .env.example
├── package.json
├── jsconfig.json
└── vite.config.js
```

Server baseline:

``` text
server/
├── src/
│   ├── config/env.js
│   ├── config/cors.js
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
│   │   ├── users/ [same module pattern]
│   │   └── workspaces/ [same module pattern]
│   ├── app.js
│   └── server.js
├── drizzle/migrations/
├── drizzle.config.js
├── .env
├── .env.example
├── package.json
└── jsconfig.json
```

You may add `workspace-members` or `invitations` modules under
`server/src/modules/` if necessary. Preserve all supplied folders. Do
not create `.ts` or `.tsx` files.

------------------------------------------------------------------------

# D. Detailed execution plan --- begin with Step 1

## STEP 1 --- Inspect the existing repository and report the current state

**This is the first action. Do not start generating the application
before inspection.**

1.  Inspect the root directory and identify `client/` and `server/`.
2.  Inspect all existing `package.json` files.
3.  Inspect Vite configuration, React entry points, router, global CSS
    and existing UI theme.
4.  Inspect Express entry points, existing routes, middleware and error
    handling.
5.  Inspect Drizzle configuration, schema files, migrations and database
    connection code.
6.  Inspect `.gitignore` and all environment example files.
7.  Identify existing installed dependencies and avoid duplicate
    installations.
8.  Identify existing functionality that must be preserved.
9.  Check whether any files use TypeScript. Report them; do not silently
    convert or delete unrelated existing code.
10. Check whether the local PostgreSQL server is reachable and whether
    the `taruna_one_ai` database exists, using the supplied local
    credentials where possible.

### Step 1 report required before implementation

Return: - Existing root/client/server structure. - Existing frontend and
backend entry points. - Existing dependencies relevant to the stack. -
Existing database and Drizzle state. - Whether PostgreSQL is
reachable. - Whether `taruna_one_ai` exists. - Any conflicting or
missing files. - Exact proposed files to create or modify. - Any
destructive changes you believe are necessary (do not perform them
without approval).

If the repository is empty, say so and propose the minimal setup while
preserving the mandatory structure.

**Do not stop after writing a plan if the repository is ready and no
clarification is needed.** After reporting the inspection findings,
proceed with Step 2. If a destructive change, missing credential,
inaccessible database or material architectural conflict blocks
progress, explain it and ask the product owner before proceeding.

## STEP 2 --- Establish client/server foundation

1.  Ensure the client uses Vite + React + JavaScript.
2.  Ensure the server uses Node.js + Express + JavaScript.
3.  Configure ES modules consistently, or use one consistent module
    system across each package.
4.  Create/update package scripts for development, start and build.
5.  Configure environment loading and validation.
6.  Configure CORS for `http://localhost:5173` and API server
    `http://localhost:5000`.
7.  Configure a central Express error handler.
8.  Add `GET /api/health`.
9.  Create the shared frontend `apiClient.js` with credentialed
    requests.
10. Configure React Query and React Router.
11. Confirm the frontend and backend start successfully.

Do not install unnecessary packages or replace an existing working setup
without reason.

## STEP 3 --- PostgreSQL and Drizzle foundation

Create normalized schema definitions in `server/src/database/schema/`
and relations in `server/src/database/relations/`.

Implement these minimum tables:

### `users`

-   UUID primary key
-   name
-   normalized unique email
-   password hash
-   optional phone
-   optional avatar URL
-   optional email verification timestamp
-   status
-   created/updated timestamps

### `workspaces`

-   UUID primary key
-   name
-   unique slug
-   optional logo URL
-   optional business type
-   timezone default `Asia/Kolkata`
-   currency default `INR`
-   owner user foreign key
-   created/updated timestamps

### `workspace_members`

-   UUID primary key
-   workspace foreign key
-   user foreign key
-   role: `OWNER`, `ADMIN`, `MANAGER`, `MEMBER`
-   status: `ACTIVE`, `INVITED`, `SUSPENDED` as appropriate
-   joined timestamp
-   created/updated timestamps
-   unique `(workspace_id, user_id)`

### `workspace_invitations`

-   UUID primary key
-   workspace foreign key
-   normalized invitee email
-   role (ADMIN, MANAGER or MEMBER; never OWNER)
-   hashed random token
-   invited-by user foreign key
-   expiry
-   accepted timestamp
-   revoked timestamp
-   created timestamp

### `password_reset_tokens`

-   UUID primary key
-   user foreign key
-   hashed random token
-   expiry
-   used timestamp
-   created timestamp

If using database-backed sessions, also create a secure sessions table.
Otherwise document the chosen secure cookie/session strategy and
implement revocation correctly.

Add indexes, foreign keys, unique constraints and safe deletion rules.

Create Drizzle migrations and apply them. Do not treat an untracked
schema push as the final migration process. Verify the actual database
schema.

Create an idempotent development seed. Do not create a hardcoded
production owner. Document any demo credentials.

## STEP 4 --- Authentication APIs and UI

Implement:

-   Registration
-   Login
-   Logout
-   Current authenticated user (`/auth/me`)
-   Forgot password
-   Reset password

Suggested API routes:

``` text
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me
POST /api/auth/forgot-password
POST /api/auth/reset-password
```

Requirements: - Hash passwords securely. - Use secure HTTP-only
cookies. - Do not store tokens in localStorage/sessionStorage. -
Rate-limit login and reset endpoints. - Return generic
invalid-credentials messages. - Forgot-password response must not
disclose whether an account exists. - Store only hashed reset tokens. -
Reset tokens must expire and be single-use. - Invalidate relevant
sessions after password reset. - Provide a development mail adapter that
safely exposes reset links only in development logs. - Never log raw
tokens in production.

Frontend screens: - Sign up - Login - Forgot password - Reset password

Add validation, loading, success and error states.

## STEP 5 --- Workspace onboarding and creation

After login: - No active workspace membership → show onboarding. - One
membership → enter that workspace after server validation. - Multiple
memberships → show workspace selector. - Valid invitation → allow
invitation acceptance after authentication with matching email.

Workspace creation form: - Company/workspace name (required) - Business
type (optional) - Timezone (default `Asia/Kolkata`) - Currency (default
`INR`) - Optional logo URL

Creation must be one database transaction: 1. Derive owner from
authenticated session, never from browser input. 2. Validate fields. 3.
Generate unique slug. 4. Insert workspace. 5. Insert creator's active
`OWNER` membership. 6. Commit both or roll back both.

Implement: - `POST /api/workspaces` - `GET /api/workspaces` -
`GET /api/workspaces/:workspaceId` -
`PATCH /api/workspaces/:workspaceId`

Only active members may access a workspace. Only Owner/Admin may update
basic workspace settings.

## STEP 6 --- Employee invitations and member management

Build the complete invitation lifecycle.

Owner/Admin flow: 1. Open Team Members. 2. Click Invite Member. 3. Enter
email. 4. Select Admin, Manager or Member. 5. Backend checks permission
and duplicate membership. 6. Generate cryptographically random token. 7.
Store only its hash. 8. Create expiring invitation (suggested default: 7
days). 9. Development mail adapter logs a local invitation link. 10.
Show pending invitation in the UI.

Invitee flow: 1. Open invitation link. 2. See workspace, invited email,
intended role and invitation status. 3. Register or log in using the
matching email. 4. Backend validates token, expiry, revocation and email
match. 5. Create membership and mark invitation accepted in one
transaction. 6. Redirect into the workspace.

Handle invalid, expired, revoked and already accepted invitations.
Support authorized resend and revoke actions. Prevent duplicate
memberships. Never allow inviting an Owner role.

Suggested routes:

``` text
GET    /api/workspaces/:workspaceId/members
POST   /api/workspaces/:workspaceId/invitations
GET    /api/workspaces/:workspaceId/invitations
POST   /api/invitations/accept
POST   /api/workspaces/:workspaceId/invitations/:invitationId/resend
DELETE /api/workspaces/:workspaceId/invitations/:invitationId
PATCH  /api/workspaces/:workspaceId/members/:memberId/role
DELETE /api/workspaces/:workspaceId/members/:memberId
```

## STEP 7 --- Roles and backend authorization

Implement centralized permissions.

Initial roles:

### OWNER

-   Full workspace access.
-   Update workspace settings.
-   Invite and manage members.
-   Assign Admin, Manager and Member roles.
-   Cannot accidentally remove/demote the only Owner.

### ADMIN

-   Manage permitted workspace settings and members.
-   Invite permitted roles.
-   Cannot transfer ownership or remove/demote the Owner.

### MANAGER

-   Read permitted workspace/member information.
-   No workspace security or member role administration by default.

### MEMBER

-   Basic membership and permitted workspace/profile access.
-   No member management or workspace administration.

Centralize permissions such as: - `workspace.read` -
`workspace.update` - `members.read` - `members.invite` -
`members.update_role` - `members.remove` - `invitations.create` -
`invitations.revoke`

For every protected workspace API: 1. Authenticate user. 2. Resolve
requested workspace. 3. Verify active membership. 4. Check required
permission. 5. Continue only if authorized.

Return `401` for unauthenticated, `403` for authenticated but forbidden,
and use `404` where appropriate to avoid leaking cross-workspace
resources.

The frontend may hide unauthorized actions, but backend enforcement is
mandatory.

## STEP 8 --- Phase 1 frontend screens

Create a professional, clean, responsive B2B SaaS interface consistent
with any existing project theme.

Required screens: 1. Sign up 2. Login 3. Forgot password 4. Reset
password 5. Workspace onboarding/create workspace 6. Workspace selector
7. Minimal authenticated workspace shell 8. Team members list 9. Invite
member dialog/page 10. Accept invitation 11. Workspace settings 12.
Basic profile/account menu 13. Access denied, not found, invalid/expired
invitation states

Use the shared API client and React Query. Configure cookie credentials.
Do not add full dashboard analytics or future business modules.

Every screen/form needs loading, empty, success and error states as
applicable, plus accessible labels and responsive behavior.

## STEP 9 --- Automated tests and security verification

Test at minimum:

### Authentication

-   Valid registration and duplicate email rejection
-   Valid login and invalid credential rejection
-   Logout invalidates session
-   Current-user endpoint handles valid and invalid sessions
-   Forgot password gives neutral response
-   Reset token expires and is single-use

### Workspace

-   Authenticated user creates workspace
-   Owner membership is created atomically
-   Unauthenticated workspace creation is rejected
-   User lists only their workspaces
-   User cannot access another workspace by guessing/changing ID
-   Settings updates require permission

### Invitations and roles

-   Owner/Admin can invite according to policy
-   Member cannot invite
-   Matching-email invitee can accept
-   Different email cannot accept
-   Expired/revoked/used invitation cannot be accepted
-   Duplicate membership is prevented
-   Owner cannot be demoted or removed as the only Owner
-   User cannot elevate their own role

### Security

-   No password hashes in responses
-   No raw tokens stored in database
-   Correct cookie flags
-   Exact-origin credentialed CORS
-   Auth rate limits
-   Workspace membership and permission checked server-side

Also manually verify the full journey in the browser.

------------------------------------------------------------------------

# E. Phase 1 acceptance checklist

Phase 1 is complete only when:

-   [ ] User can register, log in and log out.
-   [ ] Session persists securely across refresh.
-   [ ] Forgot/reset password works using the development mail flow.
-   [ ] New user is guided to workspace onboarding.
-   [ ] User can create a workspace.
-   [ ] Workspace creation creates the Owner membership atomically.
-   [ ] Owner can update workspace settings.
-   [ ] Owner/Admin can invite employees.
-   [ ] Invitee can register/log in and accept a matching-email
    invitation.
-   [ ] Member list shows correct roles and statuses.
-   [ ] Roles and permissions are enforced on backend APIs.
-   [ ] Cross-workspace access is blocked and tested.
-   [ ] Migrations and development seed work.
-   [ ] Critical automated tests pass.
-   [ ] Frontend and backend start/build successfully.
-   [ ] Supplied structure is preserved.
-   [ ] All application code is JavaScript/JSX only.
-   [ ] No Phase 2 or later modules have been started.

------------------------------------------------------------------------

# F. Required reporting and stop condition

After each implementation step, report: 1. What you implemented. 2.
Files created/modified. 3. Database and migration changes. 4. Commands
executed. 5. Tests actually run and exact results. 6. Known issues and
incomplete work. 7. Next step.

At the end, provide: - Completed/incomplete acceptance checklist. -
Final client and server folder tree. - Database tables and
relationships. - API endpoint list. - Authentication and invitation
flow. - Role/permission matrix. - Environment variables. - Exact
install, migrate, seed and run commands. - Test/build results. - Known
limitations and product-owner decisions needed.

**Stop after Phase 1. Do not begin Phase 2 until the product owner
reviews the result and explicitly approves it.**

------------------------------------------------------------------------

# G. Start now

Start with **STEP 1 --- Inspect the existing repository and report the
current state**.

Do not immediately generate all files. Inspect first, preserve existing
work, report findings, then proceed step by step when safe. The product
owner will share your output and implementation progress for review
before approving the next phase.
