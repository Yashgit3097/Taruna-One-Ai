import { index, integer, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { quotations } from './quotations.js';
import { quotationTemplates } from './quotationTemplates.js';
import { users } from './users.js';
import { workspaces } from './workspaces.js';

export const quotationDocuments = pgTable(
  'quotation_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    quotationId: uuid('quotation_id')
      .notNull()
      .references(() => quotations.id, { onDelete: 'cascade' }),
    templateId: uuid('template_id').references(() => quotationTemplates.id, {
      onDelete: 'set null',
    }),
    fileName: varchar('file_name', { length: 255 }).notNull(),
    storageKey: text('storage_key'),
    mimeType: varchar('mime_type', { length: 100 }).notNull().default('application/pdf'),
    fileSize: integer('file_size'),
    documentVersion: integer('document_version').notNull().default(1),
    generatedBy: uuid('generated_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('quotation_documents_ws_idx').on(table.workspaceId),
    index('quotation_documents_quotation_idx').on(table.quotationId, table.createdAt),
  ]
);
