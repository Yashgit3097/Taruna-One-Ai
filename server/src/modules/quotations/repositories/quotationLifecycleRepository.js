import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import {
  quotationAcceptances,
  quotationEmailLogs,
  quotationNegotiations,
  quotationPublicLinks,
  quotationRejections,
  quotations,
  users,
  workspaces,
} from '../../../database/schema/index.js';

export const quotationLifecycleRepository = {
  // --- Public Links ---
  async createPublicLink(data, executor = db) {
    const [created] = await executor.insert(quotationPublicLinks).values(data).returning();
    return created;
  },

  async listPublicLinks({ workspaceId, quotationId }, executor = db) {
    return executor
      .select({
        id: quotationPublicLinks.id,
        workspaceId: quotationPublicLinks.workspaceId,
        quotationId: quotationPublicLinks.quotationId,
        quotationVersion: quotationPublicLinks.quotationVersion,
        expiresAt: quotationPublicLinks.expiresAt,
        revokedAt: quotationPublicLinks.revokedAt,
        lastViewedAt: quotationPublicLinks.lastViewedAt,
        viewCount: quotationPublicLinks.viewCount,
        createdBy: quotationPublicLinks.createdBy,
        createdAt: quotationPublicLinks.createdAt,
        creatorName: users.name,
      })
      .from(quotationPublicLinks)
      .innerJoin(users, eq(quotationPublicLinks.createdBy, users.id))
      .where(
        and(
          eq(quotationPublicLinks.workspaceId, workspaceId),
          eq(quotationPublicLinks.quotationId, quotationId)
        )
      )
      .orderBy(desc(quotationPublicLinks.createdAt));
  },

  async findPublicLinkById({ linkId, quotationId, workspaceId }, executor = db) {
    const [row] = await executor
      .select()
      .from(quotationPublicLinks)
      .where(
        and(
          eq(quotationPublicLinks.id, linkId),
          eq(quotationPublicLinks.quotationId, quotationId),
          eq(quotationPublicLinks.workspaceId, workspaceId)
        )
      )
      .limit(1);
    return row || null;
  },

  async findPublicLinkByTokenHash(tokenHash, executor = db) {
    const [row] = await executor
      .select({
        link: quotationPublicLinks,
        quotation: quotations,
        workspace: workspaces,
      })
      .from(quotationPublicLinks)
      .innerJoin(quotations, eq(quotationPublicLinks.quotationId, quotations.id))
      .innerJoin(workspaces, eq(quotationPublicLinks.workspaceId, workspaces.id))
      .where(and(eq(quotationPublicLinks.tokenHash, tokenHash), isNull(quotations.deletedAt)))
      .limit(1);
    return row || null;
  },

  async revokePublicLink({ linkId, workspaceId }, executor = db) {
    const [updated] = await executor
      .update(quotationPublicLinks)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(quotationPublicLinks.id, linkId),
          eq(quotationPublicLinks.workspaceId, workspaceId),
          isNull(quotationPublicLinks.revokedAt)
        )
      )
      .returning();
    return updated || null;
  },

  async revokeAllActiveLinksForQuotation({ workspaceId, quotationId }, executor = db) {
    return executor
      .update(quotationPublicLinks)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(quotationPublicLinks.workspaceId, workspaceId),
          eq(quotationPublicLinks.quotationId, quotationId),
          isNull(quotationPublicLinks.revokedAt)
        )
      );
  },

  async touchLinkView(linkId, viewCount, executor = db) {
    await executor
      .update(quotationPublicLinks)
      .set({ lastViewedAt: new Date(), viewCount })
      .where(eq(quotationPublicLinks.id, linkId));
  },

  // --- Negotiations ---
  async createNegotiation(data, executor = db) {
    const [created] = await executor.insert(quotationNegotiations).values(data).returning();
    return created;
  },

  async listNegotiations({ workspaceId, quotationId }, executor = db) {
    return executor
      .select({
        negotiation: quotationNegotiations,
        resolver: {
          id: users.id,
          name: users.name,
        },
      })
      .from(quotationNegotiations)
      .leftJoin(users, eq(quotationNegotiations.resolvedBy, users.id))
      .where(
        and(
          eq(quotationNegotiations.workspaceId, workspaceId),
          eq(quotationNegotiations.quotationId, quotationId)
        )
      )
      .orderBy(desc(quotationNegotiations.submittedAt))
      .then((rows) =>
        rows.map((r) => ({
          ...r.negotiation,
          resolver: r.resolver?.id ? r.resolver : null,
        }))
      );
  },

  async findNegotiationById({ negotiationId, quotationId, workspaceId }, executor = db) {
    const [row] = await executor
      .select()
      .from(quotationNegotiations)
      .where(
        and(
          eq(quotationNegotiations.id, negotiationId),
          eq(quotationNegotiations.quotationId, quotationId),
          eq(quotationNegotiations.workspaceId, workspaceId)
        )
      )
      .limit(1);
    return row || null;
  },

  async updateNegotiation({ negotiationId, workspaceId, patch }, executor = db) {
    const [updated] = await executor
      .update(quotationNegotiations)
      .set(patch)
      .where(
        and(
          eq(quotationNegotiations.id, negotiationId),
          eq(quotationNegotiations.workspaceId, workspaceId)
        )
      )
      .returning();
    return updated || null;
  },

  // --- Acceptances & Rejections ---
  async createAcceptance(data, executor = db) {
    const [created] = await executor.insert(quotationAcceptances).values(data).returning();
    return created;
  },

  async findAcceptanceByQuotation({ workspaceId, quotationId }, executor = db) {
    const [row] = await executor
      .select()
      .from(quotationAcceptances)
      .where(
        and(
          eq(quotationAcceptances.workspaceId, workspaceId),
          eq(quotationAcceptances.quotationId, quotationId)
        )
      )
      .limit(1);
    return row || null;
  },

  async createRejection(data, executor = db) {
    const [created] = await executor.insert(quotationRejections).values(data).returning();
    return created;
  },

  async findRejectionByQuotation({ workspaceId, quotationId }, executor = db) {
    const [row] = await executor
      .select()
      .from(quotationRejections)
      .where(
        and(
          eq(quotationRejections.workspaceId, workspaceId),
          eq(quotationRejections.quotationId, quotationId)
        )
      )
      .limit(1);
    return row || null;
  },

  async createEmailLog(data, executor = db) {
    const [created] = await executor.insert(quotationEmailLogs).values(data).returning();
    return created;
  },

  async listEmailLogs({ workspaceId, quotationId }, executor = db) {
    return executor
      .select({
        log: quotationEmailLogs,
        senderName: users.name,
      })
      .from(quotationEmailLogs)
      .innerJoin(users, eq(quotationEmailLogs.sentBy, users.id))
      .where(
        and(
          eq(quotationEmailLogs.workspaceId, workspaceId),
          eq(quotationEmailLogs.quotationId, quotationId)
        )
      )
      .orderBy(desc(quotationEmailLogs.sentAt))
      .then((rows) => rows.map((r) => ({ ...r.log, senderName: r.senderName })));
  },
};
