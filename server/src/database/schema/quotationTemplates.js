import { boolean, index, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from './users.js';
import { workspaces } from './workspaces.js';

export const quotationTemplates = pgTable(
  'quotation_templates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 150 }).notNull(),
    description: text('description'),
    isDefault: boolean('is_default').notNull().default(false),
    logoUrl: text('logo_url'),
    primaryColor: varchar('primary_color', { length: 20 }).default('#0f172a'),
    companyName: varchar('company_name', { length: 200 }),
    companyAddress: text('company_address'),
    companyEmail: varchar('company_email', { length: 255 }),
    companyPhone: varchar('company_phone', { length: 40 }),
    gstin: varchar('gstin', { length: 40 }),
    defaultCurrency: varchar('default_currency', { length: 10 }).notNull().default('INR'),
    defaultNotes: text('default_notes'),
    defaultTerms: text('default_terms'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('quotation_templates_ws_idx').on(table.workspaceId)]
);
