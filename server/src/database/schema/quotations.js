import {
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { contacts } from './contacts.js';
import { leads } from './leads.js';
import { quotationTemplates } from './quotationTemplates.js';
import { users } from './users.js';
import { workspaces } from './workspaces.js';

export const quotationCounters = pgTable(
  'quotation_counters',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    year: integer('year').notNull(),
    lastNumber: integer('last_number').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('quotation_counters_ws_year_uidx').on(table.workspaceId, table.year)]
);

export const quotations = pgTable(
  'quotations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    quotationNumber: varchar('quotation_number', { length: 50 }).notNull(),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    leadId: uuid('lead_id').references(() => leads.id, { onDelete: 'set null' }),
    templateId: uuid('template_id').references(() => quotationTemplates.id, { onDelete: 'set null' }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    assignedTo: uuid('assigned_to').references(() => users.id, { onDelete: 'set null' }),
    title: varchar('title', { length: 200 }).notNull(),
    customerNameSnapshot: varchar('customer_name_snapshot', { length: 200 }),
    customerEmailSnapshot: varchar('customer_email_snapshot', { length: 255 }),
    customerPhoneSnapshot: varchar('customer_phone_snapshot', { length: 40 }),
    customerAddressSnapshot: text('customer_address_snapshot'),
    issueDate: timestamp('issue_date', { withTimezone: true }).notNull(),
    validUntil: timestamp('valid_until', { withTimezone: true }).notNull(),
    status: varchar('status', { length: 30 }).notNull().default('DRAFT'),
    currency: varchar('currency', { length: 10 }).notNull().default('INR'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull().default('0.00'),
    discountType: varchar('discount_type', { length: 20 }).notNull().default('NONE'),
    discountValue: numeric('discount_value', { precision: 14, scale: 2 }).notNull().default('0.00'),
    discountAmount: numeric('discount_amount', { precision: 14, scale: 2 }).notNull().default('0.00'),
    taxAmount: numeric('tax_amount', { precision: 14, scale: 2 }).notNull().default('0.00'),
    grandTotal: numeric('grand_total', { precision: 14, scale: 2 }).notNull().default('0.00'),
    notes: text('notes'),
    termsAndConditions: text('terms_and_conditions'),
    internalRemarks: text('internal_remarks'),
    customFields: jsonb('custom_fields').notNull().default({}),
    currentVersion: integer('current_version').notNull().default(1),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    viewedAt: timestamp('viewed_at', { withTimezone: true }),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    rejectedAt: timestamp('rejected_at', { withTimezone: true }),
    expiredAt: timestamp('expired_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('quotations_ws_number_uidx').on(table.workspaceId, table.quotationNumber),
    index('quotations_ws_idx').on(table.workspaceId),
    index('quotations_number_idx').on(table.quotationNumber),
    index('quotations_contact_idx').on(table.contactId),
    index('quotations_lead_idx').on(table.leadId),
    index('quotations_assigned_idx').on(table.assignedTo),
    index('quotations_created_by_idx').on(table.createdBy),
    index('quotations_status_idx').on(table.status),
    index('quotations_issue_date_idx').on(table.issueDate),
    index('quotations_valid_until_idx').on(table.validUntil),
    index('quotations_deleted_at_idx').on(table.deletedAt),
    index('quotations_ws_status_idx').on(table.workspaceId, table.status),
    index('quotations_ws_created_idx').on(table.workspaceId, table.createdAt),
  ]
);
