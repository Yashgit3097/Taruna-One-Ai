import { and, asc, desc, eq, gte, ilike, isNull, lte, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '../../../database/db.js';
import { contacts, leads, quotations, users } from '../../../database/schema/index.js';

const SORT_COLUMNS = {
  createdAt: quotations.createdAt,
  issueDate: quotations.issueDate,
  validUntil: quotations.validUntil,
  grandTotal: quotations.grandTotal,
  quotationNumber: quotations.quotationNumber,
  status: quotations.status,
};

const assigneeUsers = alias(users, 'q_assignee_users');
const creatorUsers = alias(users, 'q_creator_users');

export const quotationRepository = {
  async create(data, executor = db) {
    const [created] = await executor.insert(quotations).values(data).returning();
    return created;
  },

  async findByIdRaw(quotationId, executor = db) {
    const [row] = await executor
      .select()
      .from(quotations)
      .where(and(eq(quotations.id, quotationId), isNull(quotations.deletedAt)))
      .limit(1);
    return row || null;
  },

  async findByIdWithRelations(quotationId, executor = db) {
    const [row] = await executor
      .select({
        quotation: quotations,
        creator: {
          id: creatorUsers.id,
          name: creatorUsers.name,
          email: creatorUsers.email,
        },
        assignee: {
          id: assigneeUsers.id,
          name: assigneeUsers.name,
          email: assigneeUsers.email,
        },
        contact: {
          id: contacts.id,
          firstName: contacts.firstName,
          lastName: contacts.lastName,
          companyName: contacts.companyName,
          deletedAt: contacts.deletedAt,
        },
        lead: {
          id: leads.id,
          title: leads.title,
          status: leads.status,
          deletedAt: leads.deletedAt,
        },
      })
      .from(quotations)
      .leftJoin(creatorUsers, eq(quotations.createdBy, creatorUsers.id))
      .leftJoin(assigneeUsers, eq(quotations.assignedTo, assigneeUsers.id))
      .leftJoin(contacts, eq(quotations.contactId, contacts.id))
      .leftJoin(leads, eq(quotations.leadId, leads.id))
      .where(and(eq(quotations.id, quotationId), isNull(quotations.deletedAt)))
      .limit(1);

    if (!row) return null;
    return {
      quotation: row.quotation,
      creator: row.creator?.id ? row.creator : null,
      assignee: row.assignee?.id ? row.assignee : null,
      contact: row.contact?.id && !row.contact.deletedAt ? row.contact : null,
      lead: row.lead?.id && !row.lead.deletedAt ? row.lead : null,
    };
  },

  async list(
    {
      workspaceId,
      q,
      status,
      contactId,
      leadId,
      assignedTo,
      createdBy,
      startDate,
      endDate,
      validUntil,
      sortBy,
      sortOrder,
      page,
      limit,
    },
    executor = db
  ) {
    const conditions = [eq(quotations.workspaceId, workspaceId), isNull(quotations.deletedAt)];

    if (status) conditions.push(eq(quotations.status, status));
    if (contactId) conditions.push(eq(quotations.contactId, contactId));
    if (leadId) conditions.push(eq(quotations.leadId, leadId));
    if (assignedTo) conditions.push(eq(quotations.assignedTo, assignedTo));
    if (createdBy) conditions.push(eq(quotations.createdBy, createdBy));
    if (startDate) conditions.push(gte(quotations.issueDate, new Date(startDate)));
    if (endDate) {
      const end = new Date(endDate);
      if (endDate.length === 10) end.setUTCHours(23, 59, 59, 999);
      conditions.push(lte(quotations.issueDate, end));
    }
    if (validUntil) {
      const end = new Date(validUntil);
      if (validUntil.length === 10) end.setUTCHours(23, 59, 59, 999);
      conditions.push(lte(quotations.validUntil, end));
    }
    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(quotations.quotationNumber, pattern),
          ilike(quotations.title, pattern),
          ilike(quotations.customerNameSnapshot, pattern),
          ilike(quotations.customerEmailSnapshot, pattern)
        )
      );
    }

    const whereClause = and(...conditions);
    const sortCol = SORT_COLUMNS[sortBy] || quotations.createdAt;
    const orderExpr = sortOrder === 'asc' ? asc(sortCol) : desc(sortCol);
    const offset = (page - 1) * limit;

    const [countRow] = await executor
      .select({ count: sql`count(*)::int` })
      .from(quotations)
      .where(whereClause);

    const rows = await executor
      .select({
        quotation: quotations,
        creator: {
          id: creatorUsers.id,
          name: creatorUsers.name,
          email: creatorUsers.email,
        },
        assignee: {
          id: assigneeUsers.id,
          name: assigneeUsers.name,
          email: assigneeUsers.email,
        },
      })
      .from(quotations)
      .leftJoin(creatorUsers, eq(quotations.createdBy, creatorUsers.id))
      .leftJoin(assigneeUsers, eq(quotations.assignedTo, assigneeUsers.id))
      .where(whereClause)
      .orderBy(orderExpr, desc(quotations.createdAt))
      .limit(limit)
      .offset(offset);

    const total = countRow?.count || 0;
    return {
      items: rows.map((r) => ({
        quotation: r.quotation,
        creator: r.creator?.id ? r.creator : null,
        assignee: r.assignee?.id ? r.assignee : null,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  async update(quotationId, workspaceId, patch, executor = db) {
    const [updated] = await executor
      .update(quotations)
      .set({ ...patch, updatedAt: new Date() })
      .where(
        and(
          eq(quotations.id, quotationId),
          eq(quotations.workspaceId, workspaceId),
          isNull(quotations.deletedAt)
        )
      )
      .returning();
    return updated || null;
  },

  async softDelete(quotationId, workspaceId, executor = db) {
    const [deleted] = await executor
      .update(quotations)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(quotations.id, quotationId),
          eq(quotations.workspaceId, workspaceId),
          isNull(quotations.deletedAt)
        )
      )
      .returning();
    return deleted || null;
  },
};
