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
import { tasks } from './tasks.js';
import { users } from './users.js';
import { workspaces } from './workspaces.js';

export const workspaceAutomationRules = pgTable(
  'workspace_automation_rules',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    templateKey: varchar('template_key', { length: 60 }),
    name: varchar('name', { length: 150 }).notNull(),
    description: text('description'),
    triggerType: varchar('trigger_type', { length: 60 }).notNull(),
    conditions: jsonb('conditions').notNull().default({}),
    actions: jsonb('actions').notNull().default([]),
    configuration: jsonb('configuration').notNull().default({}),
    workflowStatus: varchar('workflow_status', { length: 20 }).notNull().default('ACTIVE'),
    version: integer('version').notNull().default(1),
    workflowDefinition: jsonb('workflow_definition'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    isActive: boolean('is_active').notNull().default(true),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('ws_automation_rules_ws_idx').on(table.workspaceId),
    index('ws_automation_rules_trigger_idx').on(table.workspaceId, table.triggerType, table.isActive),
  ]
);

export const automationExecutions = pgTable(
  'automation_executions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    ruleId: uuid('rule_id')
      .notNull()
      .references(() => workspaceAutomationRules.id, { onDelete: 'cascade' }),
    triggerEventId: varchar('trigger_event_id', { length: 160 }).notNull(),
    entityType: varchar('entity_type', { length: 30 }).notNull(),
    entityId: uuid('entity_id').notNull(),
    idempotencyKey: varchar('idempotency_key', { length: 220 }).notNull(),
    status: varchar('status', { length: 20 }).notNull().default('SUCCESS'),
    workflowVersion: integer('workflow_version').notNull().default(1),
    currentNodeId: varchar('current_node_id', { length: 80 }),
    resumeAt: timestamp('resume_at', { withTimezone: true }),
    waitConfig: jsonb('wait_config'),
    nodeResults: jsonb('node_results').notNull().default([]),
    retryCount: integer('retry_count').notNull().default(0),
    maxRetries: integer('max_retries').notNull().default(3),
    result: jsonb('result').notNull().default({}),
    errorDetails: text('error_details'),
    executedAt: timestamp('executed_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('automation_executions_idemp_uidx').on(table.idempotencyKey),
    index('automation_executions_ws_rule_idx').on(table.workspaceId, table.ruleId, table.executedAt),
    index('automation_executions_waiting_idx').on(table.status, table.resumeAt),
  ]
);

export const followUpRecommendations = pgTable(
  'follow_up_recommendations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    entityType: varchar('entity_type', { length: 20 }).notNull(), // LEAD | CONTACT
    entityId: uuid('entity_id').notNull(),
    recommendationKey: varchar('recommendation_key', { length: 120 }).notNull(),
    suggestedAction: varchar('suggested_action', { length: 200 }).notNull(),
    reason: text('reason').notNull(),
    activityType: varchar('activity_type', { length: 60 }).notNull().default('FOLLOW_UP'),
    status: varchar('status', { length: 20 }).notNull().default('ACTIVE'), // ACTIVE | DISMISSED | CONVERTED
    taskId: uuid('task_id').references(() => tasks.id, { onDelete: 'set null' }),
    actedBy: uuid('acted_by').references(() => users.id, { onDelete: 'set null' }),
    actedAt: timestamp('acted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('follow_up_recs_entity_key_uidx').on(
      table.workspaceId,
      table.entityType,
      table.entityId,
      table.recommendationKey
    ),
    index('follow_up_recs_ws_status_idx').on(table.workspaceId, table.status),
  ]
);
