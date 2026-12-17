import { index, jsonb, numeric, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { contacts } from './contacts.js';
import { users } from './users.js';
import { workspaces } from './workspaces.js';

export const leads = pgTable(
  'leads',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 180 }).notNull(),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    companyName: varchar('company_name', { length: 150 }),
    email: varchar('email', { length: 255 }),
    phone: varchar('phone', { length: 40 }),
    source: varchar('source', { length: 50 }).notNull().default('Website'),
    status: varchar('status', { length: 30 }).notNull().default('NEW'),
    estimatedValue: numeric('estimated_value', { precision: 14, scale: 2 }).notNull().default('0'),
    priority: varchar('priority', { length: 20 }).notNull().default('MEDIUM'),
    assignedTo: uuid('assigned_to').references(() => users.id, { onDelete: 'set null' }),
    expectedClosingDate: timestamp('expected_closing_date', { withTimezone: true }),
    description: text('description'),
    customFields: jsonb('custom_fields').notNull().default({}),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    index('leads_workspace_id_idx').on(table.workspaceId),
    index('leads_workspace_status_idx').on(table.workspaceId, table.status),
    index('leads_workspace_priority_idx').on(table.workspaceId, table.priority),
    index('leads_workspace_assigned_idx').on(table.workspaceId, table.assignedTo),
    index('leads_contact_id_idx').on(table.contactId),
    index('leads_workspace_deleted_idx').on(table.workspaceId, table.deletedAt),
  ]
);
