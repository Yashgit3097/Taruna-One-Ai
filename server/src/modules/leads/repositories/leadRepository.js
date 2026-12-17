import { and, asc, desc, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { contacts, leads, users } from '../../../database/schema/index.js';

const SORT_COLUMNS = {
  createdAt: leads.createdAt,
  updatedAt: leads.updatedAt,
  estimatedValue: leads.estimatedValue,
  expectedClosingDate: leads.expectedClosingDate,
  title: leads.title,
};

export const leadRepository = {
  async create(data, executor = db) {
    const [created] = await executor.insert(leads).values(data).returning();
    return created;
  },

  async findByIdRaw(leadId, executor = db) {
    const [row] = await executor
      .select()
      .from(leads)
      .where(and(eq(leads.id, leadId), isNull(leads.deletedAt)))
      .limit(1);
    return row || null;
  },

  async findByIdWithRelations(leadId, executor = db) {
    const [row] = await executor
      .select({
        lead: leads,
        assignee: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
        contact: {
          id: contacts.id,
          firstName: contacts.firstName,
          lastName: contacts.lastName,
          email: contacts.email,
          companyName: contacts.companyName,
          deletedAt: contacts.deletedAt,
        },
      })
      .from(leads)
      .leftJoin(users, eq(leads.assignedTo, users.id))
      .leftJoin(contacts, eq(leads.contactId, contacts.id))
      .where(and(eq(leads.id, leadId), isNull(leads.deletedAt)))
      .limit(1);

    if (!row) return null;
    return {
      lead: row.lead,
      assignee: row.assignee?.id ? row.assignee : null,
      contact: row.contact?.id && !row.contact.deletedAt ? row.contact : null,
    };
  },

  async list(
    { workspaceId, q, status, priority, source, assignedTo, cfKey, cfValue, sortBy, sortOrder, page, limit },
    executor = db
  ) {
    const conditions = [eq(leads.workspaceId, workspaceId), isNull(leads.deletedAt)];

    if (status) conditions.push(eq(leads.status, status));
    if (priority) conditions.push(eq(leads.priority, priority));
    if (source) conditions.push(eq(leads.source, source));
    if (assignedTo) conditions.push(eq(leads.assignedTo, assignedTo));

    if (cfKey && cfValue !== undefined && cfValue !== '') {
      conditions.push(
        or(
          sql`${leads.customFields}->>${cfKey} ILIKE ${`%${cfValue}%`}`,
          sql`${leads.customFields}->${cfKey} @> ${JSON.stringify([cfValue])}::jsonb`
        )
      );
    }

    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(leads.title, pattern),
          ilike(leads.companyName, pattern),
          ilike(leads.email, pattern),
          ilike(leads.phone, pattern),
          sql`${leads.customFields}::text ILIKE ${pattern}`
        )
      );
    }

    const whereClause = and(...conditions);
    const sortCol = SORT_COLUMNS[sortBy] || leads.createdAt;
    const orderExpr = sortOrder === 'asc' ? asc(sortCol) : desc(sortCol);
    const offset = (page - 1) * limit;

    const [countRow] = await executor
      .select({ count: sql`count(*)::int` })
      .from(leads)
      .where(whereClause);

    const rows = await executor
      .select({
        lead: leads,
        assignee: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
        contact: {
          id: contacts.id,
          firstName: contacts.firstName,
          lastName: contacts.lastName,
          email: contacts.email,
          companyName: contacts.companyName,
          deletedAt: contacts.deletedAt,
        },
      })
      .from(leads)
      .leftJoin(users, eq(leads.assignedTo, users.id))
      .leftJoin(contacts, eq(leads.contactId, contacts.id))
      .where(whereClause)
      .orderBy(orderExpr, desc(leads.createdAt))
      .limit(limit)
      .offset(offset);

    const total = countRow?.count || 0;
    return {
      items: rows.map((r) => ({
        lead: r.lead,
        assignee: r.assignee?.id ? r.assignee : null,
        contact: r.contact?.id && !r.contact.deletedAt ? r.contact : null,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  async update(leadId, workspaceId, patch, executor = db) {
    const [updated] = await executor
      .update(leads)
      .set({ ...patch, updatedAt: new Date() })
      .where(
        and(eq(leads.id, leadId), eq(leads.workspaceId, workspaceId), isNull(leads.deletedAt))
      )
      .returning();
    return updated || null;
  },

  async softDelete(leadId, workspaceId, executor = db) {
    const [deleted] = await executor
      .update(leads)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(eq(leads.id, leadId), eq(leads.workspaceId, workspaceId), isNull(leads.deletedAt))
      )
      .returning();
    return deleted || null;
  },
};
