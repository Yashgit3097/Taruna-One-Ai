import {
  boolean,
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
import { workspaces } from './workspaces.js';

export const workspaceCrmProfiles = pgTable(
  'workspace_crm_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    industryKey: varchar('industry_key', { length: 50 }).notNull().default('OTHER'),
    businessType: varchar('business_type', { length: 150 }),
    businessDescription: text('business_description'),
    productsOrServices: text('products_or_services'),
    terminology: jsonb('terminology').notNull().default({}),
    pricingConfig: jsonb('pricing_config').notNull().default({}),
    automationConfig: jsonb('automation_config').notNull().default({}),
    aiContext: text('ai_context'),
    configurationVersion: integer('configuration_version').notNull().default(1),
    setupCompleted: boolean('setup_completed').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('workspace_crm_profiles_ws_uidx').on(table.workspaceId)]
);

export const workspaceCrmFields = pgTable(
  'workspace_crm_fields',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    entityType: varchar('entity_type', { length: 30 }).notNull(),
    fieldKey: varchar('field_key', { length: 80 }).notNull(),
    label: varchar('label', { length: 120 }).notNull(),
    description: text('description'),
    fieldType: varchar('field_type', { length: 30 }).notNull(),
    options: jsonb('options').notNull().default([]),
    validationRules: jsonb('validation_rules').notNull().default({}),
    required: boolean('required').notNull().default(false),
    searchable: boolean('searchable').notNull().default(true),
    filterable: boolean('filterable').notNull().default(false),
    visibleInList: boolean('visible_in_list').notNull().default(false),
    visibleInDetails: boolean('visible_in_details').notNull().default(true),
    visibleInForm: boolean('visible_in_form').notNull().default(true),
    defaultValue: jsonb('default_value'),
    displayOrder: integer('display_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('workspace_crm_fields_ws_entity_key_uidx').on(
      table.workspaceId,
      table.entityType,
      table.fieldKey
    ),
    index('workspace_crm_fields_ws_entity_idx').on(
      table.workspaceId,
      table.entityType,
      table.isActive
    ),
  ]
);

export const workspaceLeadStages = pgTable(
  'workspace_lead_stages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    stageKey: varchar('stage_key', { length: 50 }).notNull(),
    label: varchar('label', { length: 100 }).notNull(),
    description: text('description'),
    displayOrder: integer('display_order').notNull().default(0),
    colour: varchar('colour', { length: 20 }).notNull().default('#334155'),
    isDefault: boolean('is_default').notNull().default(false),
    isClosed: boolean('is_closed').notNull().default(false),
    outcome: varchar('outcome', { length: 20 }).notNull().default('OPEN'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('workspace_lead_stages_ws_key_uidx').on(table.workspaceId, table.stageKey),
    index('workspace_lead_stages_ws_order_idx').on(table.workspaceId, table.displayOrder),
  ]
);

export const workspaceActivityTypes = pgTable(
  'workspace_activity_types',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    activityKey: varchar('activity_key', { length: 50 }).notNull(),
    label: varchar('label', { length: 100 }).notNull(),
    description: text('description'),
    defaultDuration: integer('default_duration'),
    icon: varchar('icon', { length: 40 }).default('Calendar'),
    colour: varchar('colour', { length: 20 }).default('#0f172a'),
    isActive: boolean('is_active').notNull().default(true),
    displayOrder: integer('display_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('workspace_activity_types_ws_key_uidx').on(table.workspaceId, table.activityKey),
    index('workspace_activity_types_ws_order_idx').on(table.workspaceId, table.displayOrder),
  ]
);
