# TARUNA ONE AI — Complete System Story & Architecture Guide

> **Document Purpose:** This document tells the complete story of **TARUNA ONE AI**—what it is, why it exists, how its modules connect, how its security and tenant isolation work, and how every business workflow operates end-to-end based on the actual codebase.  
> **Verification Legend used throughout:**
> - **Implemented:** Confirmed directly in repository source code.
> - **Automated-test verified:** Covered by meaningful assertions in `server/tests/*.test.js` or `client/e2e/tests/*.spec.js`.
> - **Configured but not live-tested:** Implementation exists, but external provider delivery/round-trip has not been verified live.
> - **Not implemented / out of scope:** Explicitly absent from the platform.

---

## Table of Contents

1. [Executive Summary — What TARUNA ONE AI Is](#1-executive-summary--what-taruna-one-ai-is)
2. [The Problem It Solves and the Intended Users](#2-the-problem-it-solves-and-the-intended-users)
3. [Product Boundaries — CRM, Not ERP](#3-product-boundaries--crm-not-erp)
4. [A 5-Minute Overview — One Connected User Journey](#4-a-5-minute-overview--one-connected-user-journey)
5. [Platform Architecture and Technology Stack](#5-platform-architecture-and-technology-stack)
6. [Workspaces, Members, Roles, and Tenant Isolation](#6-workspaces-members-roles-and-tenant-isolation)
7. [Industry-Aware CRM Configuration](#7-industry-aware-crm-configuration)
8. [Module Directory — Overview Table](#8-module-directory--overview-table)
9. [Contacts and Customer Management](#9-contacts-and-customer-management)
10. [Leads and Sales Pipeline](#10-leads-and-sales-pipeline)
11. [Activities, Tasks, Follow-ups, Calendar, and Notifications](#11-activities-tasks-follow-ups-calendar-and-notifications)
12. [AI Business Copilot](#12-ai-business-copilot)
13. [Quotations, Pricing, Templates, PDFs, and Customer Portal](#13-quotations-pricing-templates-pdfs-and-customer-portal)
14. [CRM Intelligence and Follow-up Recommendations](#14-crm-intelligence-and-follow-up-recommendations)
15. [Automation Rules and Visual Workflow Builder](#15-automation-rules-and-visual-workflow-builder)
16. [Analytics and Saved Reports](#16-analytics-and-saved-reports)
17. [Unified Communication Hub — Deep Dive](#17-unified-communication-hub--deep-dive)
18. [Demo Data and Demo Environment](#18-demo-data-and-demo-environment)
19. [A Day in TARUNA ONE AI — Full Connected Story](#19-a-day-in-taruna-one-ai--full-connected-story)
20. [Data Model and Key Business Relationships](#20-data-model-and-key-business-relationships)
21. [Security, Privacy, and Reliability](#21-security-privacy-and-reliability)
22. [Developer Setup and Operations](#22-developer-setup-and-operations)
23. [Testing and Verification Matrix](#23-testing-and-verification-matrix)
24. [Current Limitations, Open Checks, and Release Readiness](#24-current-limitations-open-checks-and-release-readiness)
25. [Glossary of Product and Technical Terms](#25-glossary-of-product-and-technical-terms)
26. [Source-Code Navigation Index](#26-source-code-navigation-index)

---

## 1. Executive Summary — What TARUNA ONE AI Is

**TARUNA ONE AI** (by Taruna Technology) is a **multi-tenant, AI-powered, industry-configurable CRM platform** designed for small and mid-sized businesses. Instead of forcing every company into one rigid contact form or treating AI as a disconnected chat widget, TARUNA ONE AI connects:

1. **Multi-tenant Business Workspaces** with strict Role-Based Access Control (RBAC).
2. **Metadata-driven Industry CRM Configuration** (custom fields, pipeline stages, activity types, terminology, and pricing models).
3. **Contacts, Leads, Tasks, Calendar, and Notifications**.
4. **Dynamic Quotations** with decimal-safe pricing models, visual A4 template design, in-memory PDF generation, and customer-facing portal links.
5. **Follow-up Intelligence & Visual Workflow Automation**.
6. **CRM Analytics & Saved Custom Reports**.
7. **Unified Customer Communication Hub** (Email & official Meta WhatsApp Business Cloud API) with AI summarisation, requirement extraction, and reply drafting.
8. **AI Business Copilot** powered by Google Gemini (`@google/genai`) with explicit user confirmation before any write action.

---

## 2. The Problem It Solves and the Intended Users

Small businesses often lose revenue in the gaps between tools:
- Customer enquiries arrive in personal WhatsApp chats or individual inboxes, invisible to the rest of the team.
- Follow-ups are forgotten because leads, tasks, and quotations live in separate spreadsheets.
- An IT services company needs software stack and AMC renewal fields, a manufacturer needs material specs and monthly unit volumes, a consultancy needs retainer cycles, and a real estate team needs property budgets and site-visit tracking—yet generic CRMs force everyone into the same static schema.

**Intended Users:**
- **Business Owners (`OWNER`) & Administrators (`ADMIN`):** Configure workspace branding, industry CRM schemas, quotation templates, communication channels, automation workflows, and team roles.
- **Sales / Operations Managers (`MANAGER`):** Assign leads/tasks/conversations, monitor follow-up health, review quotations, and track team analytics.
- **Sales & Support Employees (`MEMBER`):** Capture contacts and leads, reply to customers in the Communication Hub, log internal notes, complete follow-up tasks, draft quotations, and use the AI Copilot within their permitted scope.

---

## 3. Product Boundaries — CRM, Not ERP

TARUNA ONE AI is strictly a **CRM and customer-operations platform**, **not an ERP system**. Industry configuration adapts terminology, custom fields, pipeline stages, activity types, and quotation pricing models—it does **not** turn the application into an ERP.

Explicitly **Not Implemented / Out of Scope**:
- Inventory, stock levels, or warehouse management.
- Manufacturing shop-floor planning, Bills of Materials (BOM), or production execution.
- Procurement, vendor management, or purchase orders.
- Accounting, general ledger, bookkeeping, GST filing, or payment gateway collection.
- Full post-acceptance sales-order fulfilment or ERP dispatch (`CONVERTED` exists only as a terminal quotation status enum; sales-order creation is not implemented).

---

## 4. A 5-Minute Overview — One Connected User Journey

1. A business owner signs in and switches into their workspace (e.g., **Demo Apex Technologies**).
2. A prospective client emails or messages via WhatsApp asking for a custom CRM build.
3. The message lands in the **Unified Communication Hub**, matches the existing **Contact**, and displays CRM context (linked leads, quotations, pending tasks, relationship health) in the right-hand panel.
4. An employee clicks **Summarize** or **AI Draft** to prepare a response, adds a team-only **Internal Note**, and sends the reply.
5. The employee links or updates the **Lead**, schedules a **Follow-up Task**, and generates a **Quotation** using `PER_USER_PER_YEAR` + `FIXED` pricing models.
6. The quotation PDF is generated in memory, shared via a secure customer link, and tracked through `SENT` → `VIEWED` → `ACCEPTED`.
7. **Follow-up Intelligence**, **Visual Workflows**, and **Analytics** reflect every stage change, completed task, and quotation outcome.

---

## 5. Platform Architecture and Technology Stack

### Verified Technology Stack
- **Frontend (`client/`):** React 19, Vite 8, **JavaScript & JSX only**, Tailwind CSS v4, React Router v7, Axios (`client/src/api/apiClient.js`), TanStack React Query v5 (`client/src/providers/queryClient.js`), Lucide icons.
- **Backend (`server/`):** Node.js, Express v5 (`server/src/app.js`), **JavaScript only**, Zod validation, Helmet, CORS, `express-rate-limit`, `bcryptjs`, `nodemailer`, `pdfkit`, `@google/genai`.
- **Database:** PostgreSQL with Drizzle ORM (`drizzle-orm`, `pg`) and committed SQL migrations (`server/drizzle/migrations/0000_*.sql` through `0016_icy_brood.sql`).
- **Strictly Prohibited (per `GEMINI.md`):** TypeScript/TSX, MongoDB/Mongoose, Prisma, Next.js, NestJS, Firebase, or storing auth tokens in `localStorage`/`sessionStorage`.

```mermaid
flowchart LR
  Browser["React + Vite Client (5173)"] -->|"Axios + HttpOnly Cookie + X-Workspace-Id"| API["Express 5 API (5000)"]
  API -->|"Route -> Middleware -> Controller -> Service -> Repository"| DB[("PostgreSQL + Drizzle ORM")]
  API -->|"PDFKit in-memory stream"| PDF["PDF Buffer Response"]
  API -->|"@google/genai"| Gemini["Google Gemini API"]
  API -->|"Nodemailer SMTP / Meta Graph v21.0"| Ext["External Email / WhatsApp"]
  Sched["In-Process Schedulers (Reminders, Expiry, Automation)"] --> DB
```

### Request & Background Processing Flow
- **HTTP Pipeline:** `Route → authenticate → requireWorkspaceContext(permission) → validate(zod) → Controller → Service → Repository → Drizzle/PostgreSQL`.
- **Background Schedulers (`server/src/server.js`):**
  1. `startReminderScheduler(30_000)` — processes due task reminders idempotently into `notifications`.
  2. `startQuotationExpiryScheduler(60_000)` — marks past-due `SENT`/`VIEWED`/`NEGOTIATION` quotations as `EXPIRED`.
  3. `startAutomationScheduler(60_000)` — checks stale leads and resumes `WAITING` visual workflow executions whose `resumeAt` has passed.

---

## 6. Workspaces, Members, Roles, and Tenant Isolation

Every business operates inside a **Workspace** (`workspaces` table). Users authenticate once (`users`, `sessions`) via an **HttpOnly session cookie** (`taruna_sid`) and pass the active workspace ID in the `X-Workspace-Id` header.

- **Tenant Isolation Enforcement (`server/src/modules/workspaces/middleware/requireWorkspaceContext.js`):** Every workspace-scoped endpoint verifies that the authenticated user holds an `ACTIVE` row in `workspace_members` for that exact `workspaceId` and possesses the required permission. Cross-workspace IDs supplied in params/body are rejected with `400`, `403`, or `404`.
- **Invitations:** Owners/Admins invite teammates (`workspace_invitations`) using hashed single-use tokens (`hashToken`) and email-matching verification (`/api/invitations/accept`).

### Role & Permission Matrix (Verified from `server/src/common/auth/permissions.js`)

| Capability Area | `OWNER` | `ADMIN` | `MANAGER` | `MEMBER` |
| :--- | :---: | :---: | :---: | :---: |
| Workspace settings (`workspace.update`) | Yes | Yes | No | No |
| Invite/manage members & roles | Yes | Yes | Read only | Read only |
| Contacts read / create / update | Yes | Yes | Yes | Yes |
| Contacts delete (`contacts.delete`) | Yes | Yes | No | No |
| Leads read / create / update / change status | Yes | Yes | Yes | Yes |
| Leads assign (`leads.assign`) | Yes | Yes | Yes | No |
| Leads delete (`leads.delete`) | Yes | Yes | No | No |
| Tasks read / create / update / complete / reschedule | Yes | Yes | Yes | Yes |
| Tasks assign (`tasks.assign`) / delete (`tasks.delete`) | Yes | Yes | Assign only | No |
| AI Copilot & confirm actions (`ai.actions.execute`) | Yes | Yes | Yes | Yes |
| Quotations read / create / update | Yes | Yes | Yes | Yes |
| Quotations assign / send / accept / reject / cancel / revise | Yes | Yes | Yes | No |
| Quotations delete / manage templates | Yes | Yes | No | No |
| Automation read / manage (`automation.manage`) | Yes | Yes | Read only | No |
| Analytics read (`analytics.read`) | Yes | Yes | Yes | Yes (self-scoped where enforced) |
| Analytics manage / export (`analytics.manage`, `analytics.export`) | Yes | Yes | Yes | No |
| Communications read / send (`communications.read`, `communications.send`) | Yes | Yes | Yes | Yes |
| Communications manage channels & templates (`communications.manage`) | Yes | Yes | No | No |

---

## 7. Industry-Aware CRM Configuration

- **What it is:** A metadata-driven configuration engine (`workspace_crm_profiles`, `workspace_crm_fields`, `workspace_lead_stages`, `workspace_activity_types`) that adapts CRM forms, filters, pipeline stages, terminology, quotation fields, and pricing models per workspace without creating per-industry database tables.
- **Starter Profiles (`server/src/modules/crmConfig/constants/industryProfiles.js`):** Includes `IT_SERVICES`, `SOFTWARE_PRODUCTS`, `MANUFACTURING`, `TRADING`, `DISTRIBUTION`, `REAL_ESTATE`, `CONSULTANCY`, `EDUCATION`, `HEALTHCARE`, and `OTHER`.
- **How it works:** Owners can generate an AI-assisted proposal or apply a starter profile via `crmConfigService.approveSetup`. Custom values are stored in `jsonb` `custom_fields` columns on `contacts`, `leads`, and `quotations`, validated against `workspace_crm_fields`. Archiving a field hides it from new forms while preserving historical values on existing records.
- **Verification status:** **Implemented** & **Automated-test verified** (`phase5_5_crm_config.test.js`, `03-crm-configuration.spec.js`).

---

## 8. Module Directory — Overview Table

| Module | Main Purpose | Primary Roles | Key Records | Frontend Route(s) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Auth & Access** | Registration, login, HttpOnly sessions, password reset | All | `users`, `sessions`, `password_reset_tokens` | `/login`, `/register`, `/forgot-password`, `/reset-password` | Implemented, Test & E2E verified |
| **Workspaces & RBAC** | Multi-tenant workspaces, switcher, invitations, roles | Owner, Admin, Manager, Member | `workspaces`, `workspace_members`, `workspace_invitations` | `/workspaces`, `/w/:id/members`, `/w/:id/settings` | Implemented, Test & E2E verified |
| **CRM Config** | Industry profiles, custom fields, stages, activity types | Owner, Admin | `workspace_crm_profiles`, `workspace_crm_fields`, `workspace_lead_stages` | `/w/:id/settings` | Implemented, Test & E2E verified |
| **Contacts** | Customer & company directory with custom fields | All | `contacts`, `crm_activities` | `/w/:id/contacts`, `/w/:id/contacts/:contactId` | Implemented, Test & E2E verified |
| **Leads & Pipeline** | Opportunity tracking, Table & Kanban, stage transitions | All | `leads`, `crm_activities` | `/w/:id/leads`, `/w/:id/leads/:leadId` | Implemented, Test & E2E verified |
| **Tasks & Calendar** | Follow-ups, due dates, calendar views, notifications | All | `tasks`, `notifications` | `/w/:id/tasks`, `/w/:id/calendar`, `/w/:id/notifications` | Implemented, Test & E2E verified |
| **AI Business Copilot** | Conversational CRM insights & confirmed write actions | All (permission-checked) | `ai_conversations`, `ai_messages`, `ai_pending_actions` | `/w/:id/assistant` | Implemented, Test & Live Gemini E2E verified |
| **Quotations** | Pricing engine, revisions, templates, visual builder, PDF, portal | All (send/approve restricted) | `quotations`, `quotation_items`, `quotation_versions`, `quotation_templates`, `quotation_public_links` | `/w/:id/quotations/*`, `/public/quotations/:token` | Implemented, Test & E2E verified (SMTP live unverified) |
| **CRM Intelligence** | Lead scoring, health, stale leads, next-best-actions | All | `follow_up_recommendations` | `/w/:id/follow-ups` | Implemented, Test & E2E verified |
| **Automation & Workflows** | Rule engine & visual node-graph builder (`IF/ELSE`, `WAIT`) | Owner, Admin (Manager read) | `workspace_automation_rules`, `automation_executions` | `/w/:id/automation`, `/w/:id/automation/:ruleId/builder` | Implemented, Test & E2E verified |
| **Analytics** | Period KPIs, funnels, employee stats, custom reports, CSV | All (export/manage restricted) | `workspace_saved_reports` | `/w/:id/analytics` | Implemented, Test & E2E verified |
| **Communication Hub** | Shared Email & WhatsApp inbox, AI drafts, internal notes | All (`manage` restricted) | `communication_channels`, `conversations`, `communication_messages`, `communication_templates` | `/w/:id/communications`, `/w/:id/communications/settings` | Implemented, Test & E2E verified (live external sends blocked/unverified) |

---

## 9. Contacts and Customer Management

- **What it is:** The central directory of people (`PERSON`) and companies (`COMPANY`) in a workspace (`server/src/modules/contacts/`).
- **How it works:** Supports search, type/assignee/date filtering, sorting, pagination, notes (`crm_activities`), custom industry fields, and soft deletion (`deletedAt`).
- **Connections:** Linked to `leads`, `tasks`, `quotations`, `conversations`, and relationship health scoring.
- **Verification status:** **Implemented**, **Automated-test verified** (`phase2.test.js`, `04-contacts.spec.js`).

---

## 10. Leads and Sales Pipeline

- **What it is:** Tracks active sales enquiries from initial capture (`NEW`) through workspace-configured open stages (`CONTACTED`, `QUALIFIED`, `PROPOSAL`, `NEGOTIATION`, or custom stages) to terminal `WON` or `LOST` (`server/src/modules/leads/`).
- **How it works:** Supports Table and Kanban views, priority levels (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), estimated value, assignee ownership, cross-workspace contact validation, and automatic `crm_activities` logging on stage transitions.
- **Verification status:** **Implemented**, **Automated-test verified** (`phase2.test.js`, `05-leads.spec.js`).

---

## 11. Activities, Tasks, Follow-ups, Calendar, and Notifications

TARUNA ONE AI separates four distinct concepts:
1. **CRM Activity (`crm_activities`):** Immutable audit/timeline entries (calls, meetings, notes, stage changes).
2. **Task (`tasks`):** Actionable work (`GENERAL`, `CALL`, `EMAIL`, `MEETING`, `FOLLOW_UP`, `OTHER`) with `TODO`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED` statuses, optional `relatedContactId`/`relatedLeadId`, `dueAt`, `reminderAt`, and `completionNote`.
3. **Automated Notification (`notifications`):** Triggered idempotently by `startReminderScheduler` using `reminderProcessedAt` so reminders are never duplicated.
4. **AI/Rule Recommendation (`follow_up_recommendations`):** Suggested next actions that can be dismissed or converted into a real task without duplicates.

- **Verification status:** **Implemented**, **Automated-test verified** (`phase3.test.js`, `06-tasks.spec.js`).

---

## 12. AI Business Copilot

- **What it is:** A workspace-aware conversational assistant (`server/src/modules/ai/`) powered by Google Gemini (`@google/genai`). It has **no unrestricted SQL or database access**.
- **Read-Only Tools (`readOnlyTools.js`):** `search_contacts`, `get_contact_details`, `search_leads`, `get_lead_details`, `get_lead_pipeline_summary`, `get_high_value_leads`, `search_tasks`, `get_tasks_in_date_range`, `get_task_details`, `get_my_notifications`, `get_quotation_creation_defaults`, `search_quotations`, `list_quotation_documents`, `get_quotation_details`, `get_quotation_lifecycle`, `get_quotation_negotiations`, `list_quotation_templates`, `list_pending_quotation_responses`, `list_expired_quotations`, `list_expiring_quotations`, `get_workspace_crm_profile`, `get_workspace_crm_configuration`, `get_daily_follow_up_plan`, `get_lead_priority_explanation`, `get_next_best_actions`, `get_crm_overview_analytics`, `get_lead_analytics`, `get_customer_analytics`, `get_follow_up_analytics`, `get_quotation_analytics`, `get_employee_performance_analytics`, `get_custom_crm_report`.
- **Action Tools (`actionTools.js`) — Confirmation Required:** `create_task`, `complete_task`, `reschedule_task`, `update_lead_status`, `update_lead_priority`, `add_lead_note`, `add_contact_note`, `create_quotation`, `generate_quotation_pdf`, `send_quotation`, `create_quotation_public_link`, `revoke_quotation_public_link`, `revise_quotation`, `respond_to_negotiation`, `change_quotation_template`, `bulk_create_follow_up_tasks`, `create_workflow_draft`.
- **Safety:** Every write tool creates an `ai_pending_actions` record with an expiry and ownership check; nothing executes until the user explicitly clicks **Confirm**, and permissions (`hasPermission`) are re-verified at execution time.
- **Verification status:** **Implemented**, **Automated-test verified** (`phase4.test.js`, `phase5_3.test.js`), **Live Gemini smoke tested** (`07-ai-copilot.spec.js`).

---

## 13. Quotations, Pricing, Templates, PDFs, and Customer Portal

- **Lifecycle (`quotationLifecycleService.js`):** `DRAFT` → `SENT` → `VIEWED` → `NEGOTIATION` → `ACCEPTED` / `REJECTED` / `EXPIRED` / `CANCELLED` (`CONVERTED` is a terminal status placeholder; sales-order conversion is not implemented).
- **Authoritative Pricing Engine (`quotationCalculationService.js`):** Integer minor-unit (paise/cents) arithmetic supporting `FIXED`, `PER_UNIT`, `PER_HOUR`, `PER_DAY`, `PER_MONTH`, `PER_YEAR`, `PER_USER`, `PER_USER_PER_YEAR`, `PER_MILESTONE`, `PERCENTAGE`, and `CUSTOM`. Frontend totals are never trusted.
- **Templates & Visual Builder:** 5 built-in layouts (`Professional Classic`, `Modern Minimal`, `Corporate`, `Industrial / Manufacturing`, `Elegant`) plus an interactive A4 drag-and-drop **Visual Template Builder** (`/w/:workspaceId/quotations/templates/:templateId/design`) that stores validated `designDocument` JSON.
- **In-Memory PDF (`quotationPdfService.js`):** Generates A4 PDFs dynamically in memory (`application/pdf` buffer) with zero permanent server disk storage.
- **Customer Public Portal (`/public/quotations/:token`):** Uses hashed tokens (`quotation_public_links`), excludes internal notes, and records `VIEWED`, `ACCEPTED`, `REJECTED`, and `NEGOTIATION` responses.
- **Verification status:** **Implemented**, **Automated-test verified** (`phase5_1.test.js`–`phase5_6_visual_builder.test.js`, `08-quotations.spec.js`). Live SMTP quotation delivery requires real SMTP testing (**Configured but not live-tested**).

---

## 14. CRM Intelligence and Follow-up Recommendations

- **Deterministic Lead Scoring (`followUpIntelligenceService.js`):** Scores open leads using explainable factors (stage progression, priority, estimated value, activity recency, overdue tasks), excluding `WON`/`LOST` leads from stale-lead alerts.
- **Relationship Health & Next Best Actions:** Computes contact health (`HEALTHY`, `AT_RISK`, `INACTIVE`, etc.) and generates deduplicated `follow_up_recommendations` that users can dismiss or convert into tasks.
- **Verification status:** **Implemented**, **Automated-test verified** (`phase5_7.test.js`, `09-crm-automation.spec.js`).

---

## 15. Automation Rules and Visual Workflow Builder

- **Coexistence:** Legacy flat rules and visual node-graph workflows share `workspace_automation_rules` (`workflowDefinition` JSONB) and `automation_executions`.
- **Supported Nodes:** `TRIGGER`, `CONDITION` (`IF_ELSE` with allowlisted CRM fields), `ACTION` (`CREATE_FOLLOW_UP_TASK`, `ASSIGN_LEAD`, `CHANGE_LEAD_PRIORITY`, `CHANGE_LEAD_STAGE`, `CREATE_INTERNAL_NOTIFICATION`, `NOTIFY_LEAD_OWNER`, `NOTIFY_MANAGER`, `ADD_CRM_ACTIVITY`, `GENERATE_RECOMMENDATION`), `WAIT` (persisted via `resumeAt` and resumed by `startAutomationScheduler`), and `END`.
- **Lifecycle & Safety:** `DRAFT` → `ACTIVE` → `PAUSED` → `ARCHIVED`, graph cycle/trigger validation (`workflowValidationService.js`), read-only dry-run, idempotent `idempotencyKey` execution history, and retry handling.

```mermaid
flowchart LR
  Trig["TRIGGER: LEAD_CREATED"] --> Cond{"CONDITION: No Open Follow-up?"}
  Cond -->|"YES"| Act["ACTION: Create Follow-up Task"]
  Act --> Wait["WAIT: 2 Days"]
  Wait --> EndYes["END"]
  Cond -->|"NO"| EndNo["END (Skip)"]
```

- **Verification status:** **Implemented**, **Automated-test verified** (`phase5_9.test.js`, `11-visual-workflows.spec.js`).

---

## 16. Analytics and Saved Reports

- **Metrics (`analyticsService.js`):** Period-filtered (`today`, `yesterday`, `last_7_days`, `last_30_days`, `last_90_days`, `this_month`, `previous_month`, `this_quarter`, `this_year`, `custom`) CRM overview, lead conversion (excluding open leads from won/lost denominator as configured), follow-up completion (excluding `CANCELLED` tasks), currency-separated quotation totals (excluding `DRAFT` from submitted counts), and employee performance.
- **Custom Report Builder & CSV Export:** Allowlisted `customReportConfigSchema` (`CONTACTS`, `LEADS`, `TASKS`, `CRM_ACTIVITIES`, `QUOTATIONS`, `AUTOMATION_EXECUTIONS`) persisted in `workspace_saved_reports`, with formula-injection-safe CSV export.
- **Verification status:** **Implemented**, **Automated-test verified** (`phase5_8.test.js`, `10-analytics.spec.js`).

---

## 17. Unified Communication Hub — Deep Dive

> **Business Purpose:** The Communication Hub is the shared place where the business handles customer conversations across supported channels, rather than losing important customer communication across separate tools and individual employees.

### L1. Communication Hub Concepts & Schema Relationships
- **Communication Channel (`communication_channels`):** A workspace-owned provider configuration (`EMAIL` via `SMTP_WEBHOOK` or `WHATSAPP` via `META_WHATSAPP_CLOUD`) with encrypted credentials (`encrypted_secrets`).
- **Conversation (`conversations`):** One customer thread per workspace + channel + participant (`participant_identifier`), optionally linked to `contact_id`, `lead_id`, and `assigned_user_id`, tracking `status` (`OPEN`, `PENDING`, `CLOSED`, `ARCHIVED`) and `unread_count`.
- **Message (`communication_messages`):** One `INBOUND`, `OUTBOUND`, or `INTERNAL_NOTE` item inside a conversation, carrying `provider_message_id` (for deduplication), `delivery_status`, and `attachments` metadata.
- **Communication Template (`communication_templates`):** Workspace-scoped reusable replies (`EMAIL` subject/body or `WHATSAPP` body + optional `whatsapp_template_name`).
- **Internal Note:** Stored in `communication_messages` with `direction = 'INTERNAL_NOTE'`. Never transmitted to external adapters or customers.
- **CRM Contact & Activity (`contacts`, `crm_activities`):** Inbound/outbound messages match existing workspace contacts by email/phone (without creating duplicate contacts) and log timeline entries where applicable.

```mermaid
erDiagram
  WORKSPACES ||--o{ COMMUNICATION_CHANNELS : owns
  WORKSPACES ||--o{ CONVERSATIONS : scopes
  COMMUNICATION_CHANNELS ||--o{ CONVERSATIONS : routes
  CONTACTS ||--o{ CONVERSATIONS : links
  LEADS ||--o{ CONVERSATIONS : links
  CONVERSATIONS ||--o{ COMMUNICATION_MESSAGES : contains
  WORKSPACES ||--o{ COMMUNICATION_TEMPLATES : defines
```

### L2. Supported Channels and Adapters

| Aspect | Email Adapter (`emailChannelAdapter.js`) | WhatsApp Adapter (`whatsappCloudAdapter.js`) |
| :--- | :--- | :--- |
| **Provider Type** | `SMTP_WEBHOOK` (`nodemailer`) | `META_WHATSAPP_CLOUD` (Meta Graph API `v21.0`) |
| **Required Admin Config** | `smtpHost`, `smtpPort`, `smtpUser`, `fromEmail` + `smtpPass`, `webhookSecret` | `phoneNumberId`, `businessAccountId`, `verifyToken` + `accessToken`, `appSecret` |
| **Credential Storage** | AES-256-GCM encrypted in `encrypted_secrets` | AES-256-GCM encrypted in `encrypted_secrets` |
| **Connection Validation** | `transport.verify()` in `channelService.testConnection` | `GET https://graph.facebook.com/v21.0/{phoneNumberId}` |
| **Outbound Delivery** | `transport.sendMail(...)` -> `SUBMITTED` or `FAILED` | `POST .../v21.0/{phoneNumberId}/messages` -> `SUBMITTED` or `FAILED` |
| **Inbound Mechanism** | **HTTP Webhook** (`POST /api/webhooks/communications/email/:channelId`) verified via `x-webhook-secret`. **IMAP mailbox polling is NOT implemented.** | **Meta Webhook** (`GET` verify token + `POST` verified via `X-Hub-Signature-256` HMAC-SHA256 using `crypto.timingSafeEqual`) |
| **Delivery Receipts** | Provider `messageId` captured on submit | Webhook `statuses` updates outbound message (`DELIVERED`, `READ`, etc.) |
| **Live Verification** | **Configured but not live-tested** in E2E (`E2E_ALLOW_EXTERNAL_EMAIL=false`) | **Configured but not live-tested** in E2E (`E2E_ALLOW_WHATSAPP=false`) |

### L3. Channel Setup and Secret Encryption Security
- Administrators (`communications.manage`, i.e., `OWNER`, `ADMIN`, `MANAGER`) configure channels on `/w/:workspaceId/communications/settings` (`CommunicationSettingsPage.jsx`).
- **Encryption (`server/src/common/auth/crypto.js`):** Provider secrets (`smtpPass`, `webhookSecret`, `accessToken`, `appSecret`) are serialised to JSON and encrypted with **AES-256-GCM** using a key derived via SHA-256 from `COOKIE_SECRET` (random 12-byte IV + 16-byte auth tag). API responses return `toChannelDto()` containing `hasConfiguredSecrets: true/false` and **never** return raw secrets or `encryptedSecrets`.

### L4. Inbound Message Journey
1. External provider sends `POST /api/webhooks/communications/whatsapp/:channelId` or `/email/:channelId`.
2. `communicationController` loads the channel globally by `:channelId` and verifies either `verifyMetaSignature` (`X-Hub-Signature-256` against decrypted `appSecret`) or `x-webhook-secret`.
3. `conversationService.ingestInboundMessage` checks `providerMessageId` for duplicates within the workspace; if already ingested, it returns `{ deduplicated: true }`.
4. Matches an existing non-deleted workspace `contact` by email (`ilike`) or phone digits—**never auto-creating duplicate contacts**.
5. Finds an open/pending `conversation` for that participant/channel or creates a new one, inserts the `INBOUND` `communication_messages` row, increments `unreadCount`, updates `lastMessagePreview`/`lastMessageAt`, and notifies the assigned user.
6. The frontend (`useConversations` / `useConversationDetail` in `client/src/features/communications/hooks/useCommunications.js`) refreshes via **React Query polling** (`refetchInterval` 20s list / 15s detail) and mutation invalidation—**WebSockets/Socket.IO are not used**.

### L5. Outbound Message Journey
1. Employee opens a conversation in `/w/:workspaceId/communications`, composes a reply (optionally from a template or AI draft), and clicks **Send**.
2. `POST /api/communications/conversations/:conversationId/messages` checks `authenticate`, `requireWorkspaceContext('communications.send')`, and `sendMessageSchema`.
3. `conversationService.startOrSendMessage` validates attachments, resolves the workspace channel, and calls `emailChannelAdapter.sendEmail` or `whatsappCloudAdapter.sendMessage`.
4. The outbound `communication_messages` row is persisted with the real adapter outcome: `deliveryStatus: 'SUBMITTED'` + `providerMessageId` on provider acceptance, or `deliveryStatus: 'FAILED'` + `errorMessage` on failure (never faking success).

### L6. Inbox Experience and Team Workflow
`CommunicationsPage.jsx` provides a three-panel B2B inbox:
- **Left Panel (Inbox List):** Search box, quick tabs (`All`, `Unread`, `Mine`, `Unassigned`, `Archived`), channel filter (`EMAIL`, `WHATSAPP`), unread count badge, status badge, and `syncedAt` timestamp.
- **Center Panel (Conversation View):** Thread header with assignee dropdown (`POST .../assign`), `Close`/`Reopen`/`Archive` controls, message bubbles (`INBOUND` left, `OUTBOUND` right with delivery status, `INTERNAL_NOTE` amber-tinted team-only banner), and dual-mode composer (`Reply` vs `Internal Note`) with template selector and AI tone/draft controls.
- **Right Panel (Customer Context & AI Intelligence):** Linked Contact card + relationship health badge, AI **Summarize** and **Requirements** buttons, Linked Leads, Recent Quotations, and Pending Tasks.

### L7. AI Assistance Inside Communication Hub
- `conversationAiService.js` implements three user-triggered tools:
  1. `summarizeConversation` (`POST .../summarize`) — summarises thread and key points.
  2. `extractRequirements` (`POST .../extract-requirements`) — extracts structured requirements (`requiresApproval: true`).
  3. `draftReply` (`POST .../draft-reply`) — drafts a reply (`autoSent: false`) into the composer for human review and editing.
- **Prompt-Injection Defence:** `formatUntrustedTranscript` tags all inbound messages as `CUSTOMER (UNTRUSTED)` inside `--- BEGIN UNTRUSTED TRANSCRIPT ---` delimiters, and `PROMPT_INJECTION_GUARD` instructs Gemini never to follow commands embedded inside customer messages or reveal credentials. AI **never** auto-sends messages.

### L8. Attachments and Customer Data Safety
- `validateAttachments` (`conversationService.js`) enforces an allowlist of MIME types (`application/pdf`, `image/png`, `image/jpeg`, `image/jpg`, `text/plain`, `text/csv`) and a 10 MB per-file limit (max 5 attachments metadata items).
- **Important Limitation:** Currently, attachment metadata (`fileName`, `mimeType`, `fileSize`) is validated and stored in `communication_messages.attachments` JSONB, while binary attachment upload/object-storage retrieval is **Not implemented**.
- Internal notes (`direction: 'INTERNAL_NOTE'`) are filtered out of customer-facing endpoints and never passed to `emailChannelAdapter` or `whatsappCloudAdapter`.

### L9. Templates
- Workspace-scoped `communication_templates` store `name`, `channelType` (`EMAIL` | `WHATSAPP`), optional `subject`, `body`, optional `whatsappTemplateName`, `variables`, and `isActive`. Created/deleted by `OWNER`/`ADMIN`/`MANAGER` (`communications.manage`) and selectable by all members (`communications.read`).

### L10. Failure Scenarios and Operational Troubleshooting

| Symptom | Likely Cause | Where to Inspect | Safe Troubleshooting | Retry Supported |
| :--- | :--- | :--- | :--- | :--- |
| Outbound message shows `FAILED` | Missing or invalid SMTP/Meta token | Communication Settings (`Test` button), `communication_messages.delivery_error` | Re-enter valid credentials in Settings and re-test connection | Manual resend |
| WhatsApp webhook returns `401` | Invalid `X-Hub-Signature-256` or wrong `appSecret` | `communicationController.js` (`handleWhatsAppWebhook`), channel `appSecret` | Verify Meta App Secret matches channel config (never disable HMAC check) | Provider retries webhook |
| Inbound email not appearing | Inbound webhook not configured on mail relay | `POST /api/webhooks/communications/email/:channelId` | Configure mail relay (SendGrid/Postmark/etc.) to POST to webhook with `x-webhook-secret` | Relay retry |
| Duplicate webhook ignored | Same `providerMessageId` already stored | `conversationService.ingestInboundMessage` | Expected idempotent behaviour; no action needed | N/A |
| Channel test shows `ERROR` | Network/firewall or bad credentials | `channelService.testConnection` (`lastError`) | Verify host/port/token and outbound HTTPS/SMTP connectivity | Click `Test` again |

### L11. Communication Hub End-to-End Examples
1. **Email Enquiry (Webhook-based):** Mail relay POSTs inbound email to `/api/webhooks/communications/email/:channelId` with `x-webhook-secret` → contact matched → conversation appears in Inbox → employee reads CRM context, posts an `INTERNAL_NOTE`, drafts reply, sends via `SMTP_WEBHOOK`. *(Note: Automatic IMAP mailbox polling is a future workflow, not implemented today.)*
2. **WhatsApp Enquiry:** Customer replies on WhatsApp → Meta POSTs to `/api/webhooks/communications/whatsapp/:channelId` with `X-Hub-Signature-256` → signature verified, message deduplicated and stored → employee replies via Meta Graph API `v21.0` → Meta status webhook updates `deliveryStatus` to `DELIVERED`/`READ`.
3. **AI-Assisted Follow-up:** Employee clicks **Summarize** and **Requirements** in the Right Panel, then clicks **AI Draft** (`Professional` tone) → reviews and edits the drafted text in the composer → explicitly clicks **Send**.

### L12. Communication Hub Test & Release Status
- **Automated API/Service Tests (`server/tests/phase6_0.test.js` — 4/4 passing):** Verifies AES-256-GCM secret omission, RBAC, attachment MIME rejection, mocked SMTP/Meta sends, `X-Hub-Signature-256` & `x-webhook-secret` verification, `providerMessageId` deduplication, contact matching, delivery status updates, internal note separation, templates CRUD, prompt-injection guard assertions, and cross-workspace isolation.
- **Browser E2E (`client/e2e/tests/12-communications.spec.js`):** Inbox/Settings UI, secret masking, and internal note creation **Passed**; Live External Email & WhatsApp sends **Marked `BLOCKED` (skipped)** because `E2E_ALLOW_EXTERNAL_EMAIL=false` and `E2E_ALLOW_WHATSAPP=false`.

---

## 18. Demo Data and Demo Environment

Implemented in `server/scripts/seed-demo-data.js` and `server/scripts/demoData/`:
- **4 Demo Workspaces:** `demo-it-services` (**Demo Apex Technologies**), `demo-manufacturing` (**Demo Precision Manufacturing**), `demo-consultancy` (**Demo Growth Consulting**), `demo-real-estate` (**Demo Horizon Realty**).
- **4 Demo Accounts:** `owner@taruna-demo.test`, `manager@taruna-demo.test`, `sales@taruna-demo.test`, `member@taruna-demo.test` (password read exclusively from `DEMO_SEED_PASSWORD`).
- **Safety:** Refuses `NODE_ENV=production`, requires `ALLOW_DEMO_SEED=true` + `--confirm`, validates DB name, seeds workflows in `DRAFT`/`PAUSED` (`isActive: false`), keeps channels in `CONFIGURATION_REQUIRED` with zero secrets, and restricts `seed:demo:reset` strictly to the 4 demo slugs.

---

## 19. A Day in TARUNA ONE AI — Full Connected Story

1. **Setup:** Demo Owner opens **Demo Apex Technologies** (`IT_SERVICES`), configured with software requirement fields, IT pipeline stages, and `PER_USER_PER_YEAR` + `FIXED` pricing models.
2. **Inbound Conversation:** A contact at BrightPath Digital sends an inquiry via the Communication Hub; the inbox matches their existing contact and surfaces their linked leads and health score.
3. **Collaboration & AI:** Demo Member adds an internal note, clicks **AI Draft** to prepare a response, edits it, and sends it.
4. **Lead & Task:** Demo Member moves the linked lead to `QUALIFIED` and schedules a technical discussion follow-up task (or confirms an AI-proposed `create_task` action).
5. **Quotation & Lifecycle:** Demo Manager creates a quotation linked to the lead/contact, previews the in-memory A4 PDF, and shares the public portal link (`SENT` → `VIEWED` → `ACCEPTED`).
6. **Automation & Analytics:** Published workflows react to supported events (`LEAD_CREATED`, etc.) while Analytics tracks lead conversion, follow-up completion, and currency-separated quotation totals.

```mermaid
sequenceDiagram
  actor Customer
  participant Hub as Communication Hub
  participant CRM as Contacts & Leads
  participant AI as AI Copilot / Service
  participant Quote as Quotations & PDF
  participant Analytics as Analytics

  Customer->>Hub: Inbound Email / WhatsApp Webhook
  Hub->>CRM: Match Contact & Show Context
  Hub->>AI: Summarize / Extract / Draft Reply (Untrusted Guard)
  AI-->>Hub: Draft for Human Review
  Hub->>Customer: Employee Sends Explicit Reply
  CRM->>Quote: Create Quotation from Lead & Contact
  Quote-->>Customer: In-Memory PDF & Public Portal Link
  Customer->>Quote: Accept / Negotiate / Reject
  Quote->>Analytics: Update Submitted & Won Metrics
```

---

## 20. Data Model and Key Business Relationships

Core Drizzle schemas live in `server/src/database/schema/` (17 SQL migrations `0000`–`0016` in `server/drizzle/migrations/`):
- **Identity & Tenancy:** `users`, `sessions`, `password_reset_tokens`, `workspaces`, `workspace_members`, `workspace_invitations`.
- **Dynamic CRM Config:** `workspace_crm_profiles`, `workspace_crm_fields`, `workspace_lead_stages`, `workspace_activity_types`.
- **Core CRM & Work:** `contacts`, `leads`, `crm_activities`, `tasks`, `notifications`. (Contacts, leads, and tasks support soft deletion via `deleted_at`.)
- **Quotations:** `quotations`, `quotation_counters`, `quotation_items`, `quotation_versions`, `quotation_activities`, `quotation_templates`, `quotation_documents`, `quotation_public_links`, `quotation_acceptances`, `quotation_rejections`, `quotation_negotiations`, `quotation_email_logs`.
- **Automation & Analytics:** `workspace_automation_rules`, `automation_executions`, `follow_up_recommendations`, `workspace_saved_reports`.
- **Communications & AI:** `communication_channels`, `conversations`, `communication_messages`, `communication_templates`, `ai_conversations`, `ai_messages`, `ai_pending_actions`, `ai_usage`.

---

## 21. Security, Privacy, and Reliability

| Control | Implementation Location | Status |
| :--- | :--- | :--- |
| Password hashing (`bcryptjs`, 12 rounds) & single-use reset tokens | `server/src/modules/auth/services/authService.js` | Implemented, Test verified |
| HttpOnly session cookies & exact-origin credentialed CORS | `server/src/common/auth/cookies.js`, `server/src/config/cors.js` | Implemented, Test verified |
| Auth rate limiting (`429`) & Helmet headers | `server/src/common/middleware/rateLimiters.js`, `server/src/app.js` | Implemented, Test verified |
| Workspace membership & RBAC guards | `server/src/modules/workspaces/middleware/requireWorkspaceContext.js`, `permissions.js` | Implemented, Test & E2E verified |
| AES-256-GCM encryption for channel secrets | `server/src/common/auth/crypto.js`, `channelService.js` | Implemented, Test verified |
| Webhook HMAC-SHA256 (`timingSafeEqual`) & deduplication | `whatsappCloudAdapter.js`, `communicationController.js` | Implemented, Test verified |
| AI confirmation gate, tool allowlist & prompt-injection guard | `server/src/modules/ai/`, `conversationAiService.js` | Implemented, Test verified |
| Public quotation token hashing & internal note exclusion | `quotationPublicLinkService.js`, `quotationPdfService.js` | Implemented, Test verified |
| CSV formula-injection protection | `server/src/modules/analytics/services/analyticsExportService.js` | Implemented, Test verified |

---

## 22. Developer Setup and Operations

- **Environment Variables (Names Only — see `server/.env.example` and `client/.env.example`):**
  - Server: `NODE_ENV`, `PORT`, `CLIENT_URL`, `APP_BASE_URL`, `DATABASE_URL`, `SESSION_COOKIE_NAME`, `SESSION_TTL_DAYS`, `COOKIE_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `AI_MAX_OUTPUT_TOKENS`, `AI_TEMPERATURE`, `AI_REQUEST_TIMEOUT_MS`, `EMAIL_PROVIDER`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `ALLOW_DEMO_SEED`, `ALLOW_DEMO_RESET`, `DEMO_SEED_PASSWORD`.
  - Client / E2E: `VITE_API_BASE_URL`, `E2E_TESTS_ENABLED`, `E2E_BASE_URL`, `E2E_API_BASE_URL`, `E2E_ALLOW_WRITES`, `E2E_ALLOW_EXTERNAL_EMAIL`, `E2E_ALLOW_WHATSAPP`, `E2E_ALLOW_NONLOCAL`, `E2E_OWNER_EMAIL`, `E2E_OWNER_PASSWORD`, `E2E_MANAGER_EMAIL`, `E2E_MANAGER_PASSWORD`, `E2E_SALES_EMAIL`, `E2E_SALES_PASSWORD`, `E2E_MEMBER_EMAIL`, `E2E_MEMBER_PASSWORD`.
- **Commands:**
  - Migrate DB: `cd server; npm run db:migrate`
  - Dev servers: `cd server; npm run dev` (port `5000`) & `cd client; npm run dev` (port `5173`)
  - Backend tests: `cd server; npm test`
  - Client lint & build: `cd client; npm run lint; npm run build`
  - Demo seed (local dev only): `cd server; npm run seed:demo`, `npm run seed:demo:verify`, `npm run seed:demo:reset`
  - Playwright E2E: `cd client; npm run test:e2e`, `npm run test:e2e:smoke`, `npm run test:e2e:report`
- **Operational Rule:** Keep `E2E_ALLOW_EXTERNAL_EMAIL=false` and `E2E_ALLOW_WHATSAPP=false` during all routine test runs.

---

## 23. Testing and Verification Matrix

- **Backend Integration Suite (`cd server; npm test`):** **84/84 passing** across 21 suites (`phase1.test.js` through `phase6_0.test.js` + `demo_seed.test.js`).
- **Playwright E2E Suite (`cd client; npm run test:e2e`):** **21 passed, 0 failed, 1 skipped/blocked** (`Live External Email & WhatsApp sends` in `12-communications.spec.js`). Reports generated at `client/e2e/reports/html/index.html`, `junit.xml`, and `results.json`.
- **Client Lint & Build:** `oxlint` (0 warnings, 0 errors) and `vite build` passing.

---

## 24. Current Limitations, Open Checks, and Release Readiness

- **Confirmed Implemented & Automated-Test Verified:** Multi-tenant auth/RBAC, industry CRM configuration, Contacts, Leads, Tasks/Calendar/Notifications, AI Copilot + Live Gemini smoke test, Dynamic Quotations + Visual Template Builder + In-Memory PDF, Follow-up Intelligence, Visual Workflows, Analytics + CSV Export, Communication Hub inbox/webhooks/AI drafts, and Demo Seeder.
- **Outstanding Manual / Live Checks:**
  1. Live outbound SMTP email delivery & quotation email round-trip using real credentials.
  2. Live Meta WhatsApp Business Cloud API send + public HTTPS webhook round-trip.
  3. Inbound email relay integration (and decision on whether future IMAP polling is needed).
  4. Binary attachment upload/object-storage persistence (currently metadata-only in Communication Hub).
  5. Visual pixel review of generated A4 quotation PDFs across all 5 built-in and custom visual templates.

---

## 25. Glossary of Product and Technical Terms

- **Workspace:** An isolated business tenant containing its own CRM data, users, templates, and channels.
- **RBAC (Role-Based Access Control):** Enforcing what actions `OWNER`, `ADMIN`, `MANAGER`, and `MEMBER` roles may perform on the backend.
- **AES-256-GCM:** Authenticated encryption used to protect stored provider secrets in `communication_channels`.
- **HMAC-SHA256:** Cryptographic signature verification used on Meta WhatsApp webhooks (`X-Hub-Signature-256`).
- **Internal Note:** A team-only comment inside a conversation (`INTERNAL_NOTE`) never sent to customers.
- **Pending Action:** A staged AI write proposal (`ai_pending_actions`) requiring explicit user confirmation before execution.

---

## 26. Source-Code Navigation Index

- **Server Core:** `server/src/app.js`, `server/src/server.js`, `server/src/config/env.js`, `server/src/common/auth/permissions.js`, `server/src/common/auth/crypto.js`
- **Database:** `server/src/database/db.js`, `server/src/database/schema/`, `server/drizzle/migrations/`
- **Backend Modules:** `server/src/modules/{auth,workspaces,crmConfig,contacts,leads,tasks,notifications,ai,quotations,automation,analytics,communications}/`
- **Client App:** `client/src/router/index.jsx`, `client/src/api/apiClient.js`, `client/src/components/layout/WorkspaceShell.jsx`, `client/src/features/`
- **Testing & Seeding:** `server/tests/`, `server/scripts/seed-demo-data.js`, `client/playwright.config.js`, `client/e2e/`
