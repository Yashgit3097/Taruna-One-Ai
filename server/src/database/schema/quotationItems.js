import { index, integer, jsonb, numeric, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { quotations } from './quotations.js';
import { workspaces } from './workspaces.js';

export const quotationItems = pgTable(
  'quotation_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    quotationId: uuid('quotation_id')
      .notNull()
      .references(() => quotations.id, { onDelete: 'cascade' }),
    itemType: varchar('item_type', { length: 20 }).notNull().default('PRODUCT'),
    name: varchar('name', { length: 200 }).notNull(),
    description: text('description'),
    sku: varchar('sku', { length: 80 }),
    pricingModel: varchar('pricing_model', { length: 30 }).notNull().default('PER_UNIT'),
    billingPeriod: varchar('billing_period', { length: 30 }),
    durationValue: numeric('duration_value', { precision: 12, scale: 3 }),
    percentageBase: numeric('percentage_base', { precision: 14, scale: 2 }),
    pricingMetadata: jsonb('pricing_metadata').notNull().default({}),
    quantity: numeric('quantity', { precision: 12, scale: 3 }).notNull().default('1.000'),
    unit: varchar('unit', { length: 30 }).notNull().default('unit'),
    unitPrice: numeric('unit_price', { precision: 14, scale: 2 }).notNull().default('0.00'),
    discountType: varchar('discount_type', { length: 20 }).notNull().default('NONE'),
    discountValue: numeric('discount_value', { precision: 14, scale: 2 }).notNull().default('0.00'),
    discountAmount: numeric('discount_amount', { precision: 14, scale: 2 }).notNull().default('0.00'),
    taxRate: numeric('tax_rate', { precision: 6, scale: 2 }).notNull().default('0.00'),
    taxAmount: numeric('tax_amount', { precision: 14, scale: 2 }).notNull().default('0.00'),
    lineSubtotal: numeric('line_subtotal', { precision: 14, scale: 2 }).notNull().default('0.00'),
    lineTotal: numeric('line_total', { precision: 14, scale: 2 }).notNull().default('0.00'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('quotation_items_quotation_idx').on(table.quotationId),
    index('quotation_items_ws_idx').on(table.workspaceId),
  ]
);
