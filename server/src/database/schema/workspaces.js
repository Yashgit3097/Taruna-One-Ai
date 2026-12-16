import { index, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from './users.js';

export const workspaces = pgTable(
  'workspaces',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 150 }).notNull(),
    slug: varchar('slug', { length: 160 }).notNull().unique(),
    logoUrl: text('logo_url'),
    businessType: varchar('business_type', { length: 100 }),
    timezone: varchar('timezone', { length: 80 }).notNull().default('Asia/Kolkata'),
    currency: varchar('currency', { length: 10 }).notNull().default('INR'),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('workspaces_owner_id_idx').on(table.ownerId)]
);
