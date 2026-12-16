import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { quotationDocuments, quotationTemplates, users } from '../../../database/schema/index.js';

export const quotationDocumentRepository = {
  async create(data, executor = db) {
    const [created] = await executor.insert(quotationDocuments).values(data).returning();
    return created;
  },

  async getNextDocumentVersion(quotationId, executor = db) {
    const [row] = await executor
      .select({ maxVer: sql`coalesce(max(${quotationDocuments.documentVersion}), 0)::int` })
      .from(quotationDocuments)
      .where(eq(quotationDocuments.quotationId, quotationId));
    return (row?.maxVer || 0) + 1;
  },

  async listForQuotation({ workspaceId, quotationId }, executor = db) {
    const rows = await executor
      .select({
        document: quotationDocuments,
        generator: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
        template: {
          id: quotationTemplates.id,
          name: quotationTemplates.name,
        },
      })
      .from(quotationDocuments)
      .innerJoin(users, eq(quotationDocuments.generatedBy, users.id))
      .leftJoin(quotationTemplates, eq(quotationDocuments.templateId, quotationTemplates.id))
      .where(
        and(
          eq(quotationDocuments.workspaceId, workspaceId),
          eq(quotationDocuments.quotationId, quotationId)
        )
      )
      .orderBy(desc(quotationDocuments.createdAt));

    return rows.map((r) => ({
      ...r.document,
      generator: r.generator,
      templateName: r.template?.name || 'Workspace Default',
    }));
  },

  async findById({ documentId, quotationId, workspaceId }, executor = db) {
    const [row] = await executor
      .select()
      .from(quotationDocuments)
      .where(
        and(
          eq(quotationDocuments.id, documentId),
          eq(quotationDocuments.quotationId, quotationId),
          eq(quotationDocuments.workspaceId, workspaceId)
        )
      )
      .limit(1);
    return row || null;
  },
};
