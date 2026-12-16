import { index, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { contacts } from './contacts.js';
import { leads } from './leads.js';
import { users } from './users.js';
import { workspaces } from './workspaces.js';

export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 200 }).notNull(),
    description: text('description'),
    taskType: varchar('task_type', { length: 30 }).notNull().default('GENERAL'),
    status: varchar('status', { length: 30 }).notNull().default('TODO'),
    priority: varchar('priority', { length: 20 }).notNull().default('MEDIUM'),
    assignedTo: uuid('assigned_to').references(() => users.id, { onDelete: 'set null' }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    relatedEntityType: varchar('related_entity_type', { length: 20 }).notNull().default('NONE'),
    relatedContactId: uuid('related_contact_id').references(() => contacts.id, {
      onDelete: 'set null',
    }),
    relatedLeadId: uuid('related_lead_id').references(() => leads.id, { onDelete: 'set null' }),
    dueAt: timestamp('due_at', { withTimezone: true }),
    reminderAt: timestamp('reminder_at', { withTimezone: true }),
    reminderProcessedAt: timestamp('reminder_processed_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    completedBy: uuid('completed_by').references(() => users.id, { onDelete: 'set null' }),
    completionNote: text('completion_note'),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    index('tasks_workspace_id_idx').on(table.workspaceId),
    index('tasks_workspace_status_idx').on(table.workspaceId, table.status),
    index('tasks_workspace_assigned_idx').on(table.workspaceId, table.assignedTo),
    index('tasks_workspace_due_idx').on(table.workspaceId, table.dueAt),
    index('tasks_workspace_deleted_idx').on(table.workspaceId, table.deletedAt),
    index('tasks_contact_id_idx').on(table.relatedContactId),
    index('tasks_lead_id_idx').on(table.relatedLeadId),
    index('tasks_reminder_due_idx').on(table.reminderAt, table.reminderProcessedAt),
  ]
);
