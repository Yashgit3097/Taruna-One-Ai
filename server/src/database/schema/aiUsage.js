import { index, integer, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { aiConversations } from './aiConversations.js';
import { users } from './users.js';
import { workspaces } from './workspaces.js';

export const aiUsage = pgTable(
  'ai_usage',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    conversationId: uuid('conversation_id').references(() => aiConversations.id, {
      onDelete: 'set null',
    }),
    provider: varchar('provider', { length: 40 }).notNull().default('gemini'),
    model: varchar('model', { length: 80 }).notNull(),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    totalTokens: integer('total_tokens'),
    requestStatus: varchar('request_status', { length: 30 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('ai_usage_ws_created_idx').on(table.workspaceId, table.createdAt),
    index('ai_usage_user_created_idx').on(table.userId, table.createdAt),
  ]
);
