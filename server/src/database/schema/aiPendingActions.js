import { index, jsonb, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { aiConversations } from './aiConversations.js';
import { users } from './users.js';
import { workspaces } from './workspaces.js';

export const aiPendingActions = pgTable(
  'ai_pending_actions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => aiConversations.id, { onDelete: 'cascade' }),
    actionType: varchar('action_type', { length: 60 }).notNull(),
    actionPayload: jsonb('action_payload').notNull(),
    previewData: jsonb('preview_data').notNull(),
    status: varchar('status', { length: 30 }).notNull().default('PENDING'),
    idempotencyKey: varchar('idempotency_key', { length: 120 }).notNull().unique(),
    resultData: jsonb('result_data'),
    errorMessage: text('error_message'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    executedAt: timestamp('executed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('ai_pending_actions_ws_user_status_idx').on(
      table.workspaceId,
      table.userId,
      table.status
    ),
    index('ai_pending_actions_conv_idx').on(table.conversationId, table.createdAt),
  ]
);
