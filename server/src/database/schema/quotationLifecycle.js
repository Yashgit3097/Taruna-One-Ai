import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { quotations } from './quotations.js';
import { quotationTemplates } from './quotationTemplates.js';
import { users } from './users.js';
import { workspaces } from './workspaces.js';

export const quotationPublicLinks = pgTable(
  'quotation_public_links',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    quotationId: uuid('quotation_id')
      .notNull()
      .references(() => quotations.id, { onDelete: 'cascade' }),
    quotationVersion: integer('quotation_version').notNull().default(1),
    tokenHash: varchar('token_hash', { length: 128 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    lastViewedAt: timestamp('last_viewed_at', { withTimezone: true }),
    viewCount: integer('view_count').notNull().default(0),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('quotation_public_links_token_uidx').on(table.tokenHash),
    index('quotation_public_links_ws_idx').on(table.workspaceId),
    index('quotation_public_links_quotation_idx').on(table.quotationId, table.createdAt),
  ]
);

export const quotationNegotiations = pgTable(
  'quotation_negotiations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    quotationId: uuid('quotation_id')
      .notNull()
      .references(() => quotations.id, { onDelete: 'cascade' }),
    quotationVersion: integer('quotation_version').notNull().default(1),
    requestType: varchar('request_type', { length: 40 }).notNull(),
    message: text('message').notNull(),
    customerName: varchar('customer_name', { length: 200 }),
    status: varchar('status', { length: 30 }).notNull().default('OPEN'),
    resolutionNote: text('resolution_note'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    resolvedBy: uuid('resolved_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (table) => [
    index('quotation_negotiations_ws_idx').on(table.workspaceId),
    index('quotation_negotiations_quotation_idx').on(table.quotationId, table.submittedAt),
    index('quotation_negotiations_status_idx').on(table.workspaceId, table.status),
  ]
);

export const quotationAcceptances = pgTable(
  'quotation_acceptances',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    quotationId: uuid('quotation_id')
      .notNull()
      .references(() => quotations.id, { onDelete: 'cascade' }),
    quotationVersion: integer('quotation_version').notNull().default(1),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }).defaultNow().notNull(),
    acceptanceMethod: varchar('acceptance_method', { length: 40 }).notNull().default('PUBLIC_PORTAL'),
    remarks: text('remarks'),
    metadata: jsonb('metadata'),
  },
  (table) => [
    uniqueIndex('quotation_acceptances_quotation_uidx').on(table.quotationId),
    index('quotation_acceptances_ws_idx').on(table.workspaceId),
  ]
);

export const quotationRejections = pgTable(
  'quotation_rejections',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    quotationId: uuid('quotation_id')
      .notNull()
      .references(() => quotations.id, { onDelete: 'cascade' }),
    quotationVersion: integer('quotation_version').notNull().default(1),
    customerName: varchar('customer_name', { length: 200 }).notNull(),
    reason: text('reason'),
    rejectedAt: timestamp('rejected_at', { withTimezone: true }).defaultNow().notNull(),
    metadata: jsonb('metadata'),
  },
  (table) => [
    uniqueIndex('quotation_rejections_quotation_uidx').on(table.quotationId),
    index('quotation_rejections_ws_idx').on(table.workspaceId),
  ]
);

export const quotationEmailLogs = pgTable(
  'quotation_email_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    quotationId: uuid('quotation_id')
      .notNull()
      .references(() => quotations.id, { onDelete: 'cascade' }),
    templateId: uuid('template_id').references(() => quotationTemplates.id, {
      onDelete: 'set null',
    }),
    recipientEmail: varchar('recipient_email', { length: 255 }).notNull(),
    subject: varchar('subject', { length: 255 }).notNull(),
    provider: varchar('provider', { length: 40 }).notNull(),
    messageId: varchar('message_id', { length: 255 }),
    deliveryStatus: varchar('delivery_status', { length: 30 }).notNull(),
    errorMessage: text('error_message'),
    sentBy: uuid('sent_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    sentAt: timestamp('sent_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('quotation_email_logs_ws_idx').on(table.workspaceId),
    index('quotation_email_logs_quotation_idx').on(table.quotationId, table.sentAt),
  ]
);
