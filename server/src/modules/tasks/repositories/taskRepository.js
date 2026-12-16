import { and, asc, desc, eq, gte, ilike, isNull, lt, lte, notInArray, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '../../../database/db.js';
import { contacts, leads, tasks, users } from '../../../database/schema/index.js';

const SORT_COLUMNS = {
  createdAt: tasks.createdAt,
  dueAt: tasks.dueAt,
  priority: tasks.priority,
  status: tasks.status,
  title: tasks.title,
};

const assigneeUsers = alias(users, 'assignee_users');
const creatorUsers = alias(users, 'creator_users');

export const taskRepository = {
  async create(data, executor = db) {
    const [created] = await executor.insert(tasks).values(data).returning();
    return created;
  },

  async findByIdRaw(taskId, executor = db) {
    const [row] = await executor
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, taskId), isNull(tasks.deletedAt)))
      .limit(1);
    return row || null;
  },

  async findByIdWithRelations(taskId, executor = db) {
    const [row] = await executor
      .select({
        task: tasks,
        assignee: {
          id: assigneeUsers.id,
          name: assigneeUsers.name,
          email: assigneeUsers.email,
        },
        creator: {
          id: creatorUsers.id,
          name: creatorUsers.name,
          email: creatorUsers.email,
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
          companyName: leads.companyName,
          deletedAt: leads.deletedAt,
        },
      })
      .from(tasks)
      .leftJoin(assigneeUsers, eq(tasks.assignedTo, assigneeUsers.id))
      .leftJoin(creatorUsers, eq(tasks.createdBy, creatorUsers.id))
      .leftJoin(contacts, eq(tasks.relatedContactId, contacts.id))
      .leftJoin(leads, eq(tasks.relatedLeadId, leads.id))
      .where(and(eq(tasks.id, taskId), isNull(tasks.deletedAt)))
      .limit(1);

    if (!row) return null;
    return {
      task: row.task,
      assignee: row.assignee?.id ? row.assignee : null,
      creator: row.creator?.id ? row.creator : null,
      contact: row.contact?.id && !row.contact.deletedAt ? row.contact : null,
      lead: row.lead?.id && !row.lead.deletedAt ? row.lead : null,
    };
  },

  async list(
    {
      workspaceId,
      q,
      status,
      priority,
      taskType,
      assignedTo,
      relatedEntityType,
      relatedContactId,
      relatedLeadId,
      dueFrom,
      dueTo,
      overdue,
      sortBy,
      sortOrder,
      page,
      limit,
    },
    executor = db
  ) {
    const conditions = [eq(tasks.workspaceId, workspaceId), isNull(tasks.deletedAt)];

    if (status) conditions.push(eq(tasks.status, status));
    if (priority) conditions.push(eq(tasks.priority, priority));
    if (taskType) conditions.push(eq(tasks.taskType, taskType));
    if (assignedTo) conditions.push(eq(tasks.assignedTo, assignedTo));
    if (relatedEntityType) conditions.push(eq(tasks.relatedEntityType, relatedEntityType));
    if (relatedContactId) conditions.push(eq(tasks.relatedContactId, relatedContactId));
    if (relatedLeadId) conditions.push(eq(tasks.relatedLeadId, relatedLeadId));
    if (dueFrom) conditions.push(gte(tasks.dueAt, new Date(dueFrom)));
    if (dueTo) {
      const end = new Date(dueTo);
      if (dueTo.length === 10) end.setUTCHours(23, 59, 59, 999);
      conditions.push(lte(tasks.dueAt, end));
    }
    if (overdue === 'true') {
      conditions.push(lt(tasks.dueAt, new Date()));
      conditions.push(notInArray(tasks.status, ['COMPLETED', 'CANCELLED']));
    }
    if (q) {
      const pattern = `%${q}%`;
      conditions.push(or(ilike(tasks.title, pattern), ilike(tasks.description, pattern)));
    }

    const whereClause = and(...conditions);
    const sortCol = SORT_COLUMNS[sortBy] || tasks.dueAt;
    const orderExpr =
      sortBy === 'dueAt'
        ? sortOrder === 'asc'
          ? sql`${tasks.dueAt} ASC NULLS LAST`
          : sql`${tasks.dueAt} DESC NULLS LAST`
        : sortOrder === 'asc'
          ? asc(sortCol)
          : desc(sortCol);
    const offset = (page - 1) * limit;

    const [countRow] = await executor
      .select({ count: sql`count(*)::int` })
      .from(tasks)
      .where(whereClause);

    const rows = await executor
      .select({
        task: tasks,
        assignee: {
          id: assigneeUsers.id,
          name: assigneeUsers.name,
          email: assigneeUsers.email,
        },
        creator: {
          id: creatorUsers.id,
          name: creatorUsers.name,
          email: creatorUsers.email,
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
          companyName: leads.companyName,
          deletedAt: leads.deletedAt,
        },
      })
      .from(tasks)
      .leftJoin(assigneeUsers, eq(tasks.assignedTo, assigneeUsers.id))
      .leftJoin(creatorUsers, eq(tasks.createdBy, creatorUsers.id))
      .leftJoin(contacts, eq(tasks.relatedContactId, contacts.id))
      .leftJoin(leads, eq(tasks.relatedLeadId, leads.id))
      .where(whereClause)
      .orderBy(orderExpr, desc(tasks.createdAt))
      .limit(limit)
      .offset(offset);

    const total = countRow?.count || 0;
    return {
      items: rows.map((r) => ({
        task: r.task,
        assignee: r.assignee?.id ? r.assignee : null,
        creator: r.creator?.id ? r.creator : null,
        contact: r.contact?.id && !r.contact.deletedAt ? r.contact : null,
        lead: r.lead?.id && !r.lead.deletedAt ? r.lead : null,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  async getDashboardSummary(workspaceId, userId, executor = db) {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setUTCHours(0, 0, 0, 0);
    const endOfToday = new Date(now);
    endOfToday.setUTCHours(23, 59, 59, 999);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [row] = await executor
      .select({
        myOpen: sql`count(*) FILTER (WHERE ${tasks.assignedTo} = ${userId} AND ${tasks.status} NOT IN ('COMPLETED', 'CANCELLED'))::int`,
        dueToday: sql`count(*) FILTER (WHERE ${tasks.dueAt} >= ${startOfToday} AND ${tasks.dueAt} <= ${endOfToday} AND ${tasks.status} NOT IN ('COMPLETED', 'CANCELLED'))::int`,
        overdue: sql`count(*) FILTER (WHERE ${tasks.dueAt} < ${now} AND ${tasks.status} NOT IN ('COMPLETED', 'CANCELLED'))::int`,
        completedThisWeek: sql`count(*) FILTER (WHERE ${tasks.status} = 'COMPLETED' AND ${tasks.completedAt} >= ${weekAgo})::int`,
      })
      .from(tasks)
      .where(and(eq(tasks.workspaceId, workspaceId), isNull(tasks.deletedAt)));

    return {
      myOpen: row?.myOpen || 0,
      dueToday: row?.dueToday || 0,
      overdue: row?.overdue || 0,
      completedThisWeek: row?.completedThisWeek || 0,
    };
  },

  async listByRelatedEntity(workspaceId, { contactId, leadId }, executor = db) {
    const conditions = [eq(tasks.workspaceId, workspaceId), isNull(tasks.deletedAt)];
    if (contactId) conditions.push(eq(tasks.relatedContactId, contactId));
    if (leadId) conditions.push(eq(tasks.relatedLeadId, leadId));

    const rows = await executor
      .select({
        task: tasks,
        assignee: {
          id: assigneeUsers.id,
          name: assigneeUsers.name,
          email: assigneeUsers.email,
        },
      })
      .from(tasks)
      .leftJoin(assigneeUsers, eq(tasks.assignedTo, assigneeUsers.id))
      .where(and(...conditions))
      .orderBy(sql`${tasks.dueAt} ASC NULLS LAST`, desc(tasks.createdAt))
      .limit(50);

    return rows.map((r) => ({
      task: r.task,
      assignee: r.assignee?.id ? r.assignee : null,
    }));
  },

  async update(taskId, workspaceId, patch, executor = db) {
    const [updated] = await executor
      .update(tasks)
      .set({ ...patch, updatedAt: new Date() })
      .where(
        and(eq(tasks.id, taskId), eq(tasks.workspaceId, workspaceId), isNull(tasks.deletedAt))
      )
      .returning();
    return updated || null;
  },

  async softDelete(taskId, workspaceId, executor = db) {
    const [deleted] = await executor
      .update(tasks)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(eq(tasks.id, taskId), eq(tasks.workspaceId, workspaceId), isNull(tasks.deletedAt))
      )
      .returning();
    return deleted || null;
  },
};
