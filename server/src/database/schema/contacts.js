import { index, jsonb, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from './users.js';
import { workspaces } from './workspaces.js';

export const contacts = pgTable(
  'contacts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    firstName: varchar('first_name', { length: 100 }).notNull(),
    lastName: varchar('last_name', { length: 100 }).notNull().default(''),
    companyName: varchar('company_name', { length: 150 }),
    email: varchar('email', { length: 255 }),
    phone: varchar('phone', { length: 40 }),
    alternatePhone: varchar('alternate_phone', { length: 40 }),
    jobTitle: varchar('job_title', { length: 120 }),
    contactType: varchar('contact_type', { length: 20 }).notNull().default('PERSON'),
    website: varchar('website', { length: 300 }),
    address: text('address'),
    city: varchar('city', { length: 100 }),
    state: varchar('state', { length: 100 }),
    country: varchar('country', { length: 100 }),
    postalCode: varchar('postal_code', { length: 30 }),
    description: text('description'),
    tags: text('tags').array().notNull().default([]),
    customFields: jsonb('custom_fields').notNull().default({}),
    assignedTo: uuid('assigned_to').references(() => users.id, { onDelete: 'set null' }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    index('contacts_workspace_id_idx').on(table.workspaceId),
    index('contacts_workspace_type_idx').on(table.workspaceId, table.contactType),
    index('contacts_workspace_assigned_idx').on(table.workspaceId, table.assignedTo),
    index('contacts_workspace_deleted_idx').on(table.workspaceId, table.deletedAt),
  ]
);
