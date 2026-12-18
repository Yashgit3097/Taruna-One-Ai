import { boolean, index, jsonb, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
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
    category: varchar('category', { length: 40 }).notNull().default('CLASSIC'),
    layoutKey: varchar('layout_key', { length: 40 }).notNull().default('classic'),
    isBuiltIn: boolean('is_built_in').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    isDefault: boolean('is_default').notNull().default(false),
    logoUrl: text('logo_url'),
    primaryColor: varchar('primary_color', { length: 20 }).default('#0f172a'),
    companyName: varchar('company_name', { length: 200 }),
    companyAddress: text('company_address'),
    companyEmail: varchar('company_email', { length: 255 }),
    companyPhone: varchar('company_phone', { length: 40 }),
    companyWebsite: varchar('company_website', { length: 255 }),
    gstin: varchar('gstin', { length: 40 }),
    defaultCurrency: varchar('default_currency', { length: 10 }).notNull().default('INR'),
    defaultNotes: text('default_notes'),
    defaultTerms: text('default_terms'),
    layoutConfig: jsonb('layout_config'),
    visibilityConfig: jsonb('visibility_config'),
    designDocument: jsonb('design_document'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('quotation_templates_ws_idx').on(table.workspaceId),
    index('quotation_templates_ws_active_idx').on(table.workspaceId, table.isActive),
  ]
);
