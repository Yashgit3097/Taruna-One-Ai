import { and, asc, desc, eq, gte, ilike, isNull, lte, or, sql } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import { contacts, leads, users } from '../../../database/schema/index.js';

const SORT_COLUMNS = {
  createdAt: contacts.createdAt,
  firstName: contacts.firstName,
  companyName: contacts.companyName,
  contactType: contacts.contactType,
};

export const contactRepository = {
  async create(data, executor = db) {
    const [created] = await executor.insert(contacts).values(data).returning();
    return created;
  },

  async findByIdRaw(contactId, executor = db) {
    const [row] = await executor
      .select()
      .from(contacts)
      .where(and(eq(contacts.id, contactId), isNull(contacts.deletedAt)))
      .limit(1);
    return row || null;
  },

  async findByIdWithAssignee(contactId, executor = db) {
    const [row] = await executor
      .select({
        contact: contacts,
        assignee: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
      })
      .from(contacts)
      .leftJoin(users, eq(contacts.assignedTo, users.id))
      .where(and(eq(contacts.id, contactId), isNull(contacts.deletedAt)))
      .limit(1);

    if (!row) return null;
    return {
      contact: row.contact,
      assignee: row.assignee?.id ? row.assignee : null,
    };
  },

  async list(
    { workspaceId, q, contactType, assignedTo, createdFrom, createdTo, cfKey, cfValue, sortBy, sortOrder, page, limit },
    executor = db
  ) {
    const conditions = [eq(contacts.workspaceId, workspaceId), isNull(contacts.deletedAt)];

    if (contactType) {
      conditions.push(eq(contacts.contactType, contactType));
    }
    if (assignedTo) {
      conditions.push(eq(contacts.assignedTo, assignedTo));
    }
    if (createdFrom) {
      conditions.push(gte(contacts.createdAt, new Date(createdFrom)));
    }
    if (createdTo) {
      const end = new Date(createdTo);
      if (createdTo.length === 10) {
        end.setUTCHours(23, 59, 59, 999);
      }
      conditions.push(lte(contacts.createdAt, end));
    }
    if (cfKey && cfValue !== undefined && cfValue !== '') {
      conditions.push(
        or(
          sql`${contacts.customFields}->>${cfKey} ILIKE ${`%${cfValue}%`}`,
          sql`${contacts.customFields}->${cfKey} @> ${JSON.stringify([cfValue])}::jsonb`
        )
      );
    }
    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(contacts.firstName, pattern),
          ilike(contacts.lastName, pattern),
          ilike(contacts.companyName, pattern),
          ilike(contacts.email, pattern),
          ilike(contacts.phone, pattern),
          sql`${contacts.customFields}::text ILIKE ${pattern}`
        )
      );
    }

    const whereClause = and(...conditions);
    const sortCol = SORT_COLUMNS[sortBy] || contacts.createdAt;
    const orderExpr = sortOrder === 'asc' ? asc(sortCol) : desc(sortCol);
    const offset = (page - 1) * limit;

    const [countRow] = await executor
      .select({ count: sql`count(*)::int` })
      .from(contacts)
      .where(whereClause);

    const rows = await executor
      .select({
        contact: contacts,
        assignee: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
      })
      .from(contacts)
      .leftJoin(users, eq(contacts.assignedTo, users.id))
      .where(whereClause)
      .orderBy(orderExpr, desc(contacts.createdAt))
      .limit(limit)
      .offset(offset);

    const total = countRow?.count || 0;
    return {
      items: rows.map((r) => ({
        contact: r.contact,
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

  async listRelatedLeads(workspaceId, contactId, executor = db) {
    return executor
      .select()
      .from(leads)
      .where(
        and(
          eq(leads.workspaceId, workspaceId),
          eq(leads.contactId, contactId),
          isNull(leads.deletedAt)
        )
      )
      .orderBy(desc(leads.createdAt));
  },

  async update(contactId, workspaceId, patch, executor = db) {
    const [updated] = await executor
      .update(contacts)
      .set({ ...patch, updatedAt: new Date() })
      .where(
        and(
          eq(contacts.id, contactId),
          eq(contacts.workspaceId, workspaceId),
          isNull(contacts.deletedAt)
        )
      )
      .returning();
    return updated || null;
  },

  async softDelete(contactId, workspaceId, executor = db) {
    const [deleted] = await executor
      .update(contacts)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(contacts.id, contactId),
          eq(contacts.workspaceId, workspaceId),
          isNull(contacts.deletedAt)
        )
      )
      .returning();
    return deleted || null;
  },
};
