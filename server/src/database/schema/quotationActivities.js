import { index, jsonb, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { quotations } from './quotations.js';
import { users } from './users.js';
import { workspaces } from './workspaces.js';

export const quotationActivities = pgTable(
  'quotation_activities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    quotationId: uuid('quotation_id')
      .notNull()
      .references(() => quotations.id, { onDelete: 'cascade' }),
    performedBy: uuid('performed_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    activityType: varchar('activity_type', { length: 40 }).notNull(),
    description: text('description').notNull(),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('quotation_activities_quotation_idx').on(table.quotationId, table.createdAt),
    index('quotation_activities_ws_idx').on(table.workspaceId),
  ]
);
