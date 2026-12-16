import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import {
  users,
  workspaceInvitations,
  workspaceMembers,
  workspaces,
} from '../../../database/schema/index.js';

export const workspaceRepository = {
  async findBySlug(slug, executor = db) {
    const [ws] = await executor.select().from(workspaces).where(eq(workspaces.slug, slug)).limit(1);
    return ws || null;
  },

  async findById(workspaceId, executor = db) {
    const [ws] = await executor
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);
    return ws || null;
  },

  async createWorkspace({ name, slug, businessType, timezone, currency, logoUrl, ownerId }, executor = db) {
    const [ws] = await executor
      .insert(workspaces)
      .values({
        name,
        slug,
        businessType: businessType || null,
        timezone: timezone || 'Asia/Kolkata',
        currency: currency || 'INR',
        logoUrl: logoUrl || null,
        ownerId,
      })
      .returning();
    return ws;
  },

  async updateWorkspace(workspaceId, patch, executor = db) {
    const [ws] = await executor
      .update(workspaces)
      .set({
        ...patch,
        updatedAt: new Date(),
      })
      .where(eq(workspaces.id, workspaceId))
      .returning();
    return ws || null;
  },

  async listUserWorkspaces(userId, executor = db) {
    return executor
      .select({
        workspace: workspaces,
        membership: workspaceMembers,
      })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
      .where(and(eq(workspaceMembers.userId, userId), eq(workspaceMembers.status, 'ACTIVE')))
      .orderBy(asc(workspaces.createdAt));
  },

  async findWorkspaceWithMembership(workspaceId, userId, executor = db) {
    const [row] = await executor
      .select({
        workspace: workspaces,
        membership: workspaceMembers,
      })
      .from(workspaces)
      .innerJoin(
        workspaceMembers,
        and(
          eq(workspaceMembers.workspaceId, workspaces.id),
          eq(workspaceMembers.userId, userId)
        )
      )
      .where(eq(workspaces.id, workspaceId))
      .limit(1);
    return row || null;
  },

  async createMembership({ workspaceId, userId, role, status = 'ACTIVE' }, executor = db) {
    const [member] = await executor
      .insert(workspaceMembers)
      .values({
        workspaceId,
        userId,
        role,
        status,
      })
      .returning();
    return member;
  },

  async findMemberById(workspaceId, memberId, executor = db) {
    const [row] = await executor
      .select({
        member: workspaceMembers,
        user: users,
      })
      .from(workspaceMembers)
      .innerJoin(users, eq(workspaceMembers.userId, users.id))
      .where(
        and(
          eq(workspaceMembers.id, memberId),
          eq(workspaceMembers.workspaceId, workspaceId)
        )
      )
      .limit(1);
    return row || null;
  },

  async findMemberByUserId(workspaceId, userId, executor = db) {
    const [member] = await executor
      .select()
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.userId, userId)
        )
      )
      .limit(1);
    return member || null;
  },

  async listMembers(workspaceId, executor = db) {
    return executor
      .select({
        member: workspaceMembers,
        user: users,
      })
      .from(workspaceMembers)
      .innerJoin(users, eq(workspaceMembers.userId, users.id))
      .where(eq(workspaceMembers.workspaceId, workspaceId))
      .orderBy(asc(workspaceMembers.joinedAt));
  },

  async updateMemberRole(workspaceId, memberId, role, executor = db) {
    const [updated] = await executor
      .update(workspaceMembers)
      .set({ role, updatedAt: new Date() })
      .where(
        and(
          eq(workspaceMembers.id, memberId),
          eq(workspaceMembers.workspaceId, workspaceId)
        )
      )
      .returning();
    return updated || null;
  },

  async deleteMember(workspaceId, memberId, executor = db) {
    const [deleted] = await executor
      .delete(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.id, memberId),
          eq(workspaceMembers.workspaceId, workspaceId)
        )
      )
      .returning();
    return deleted || null;
  },

  async createInvitation(
    { workspaceId, email, role, tokenHash, invitedByUserId, expiresAt },
    executor = db
  ) {
    const [inv] = await executor
      .insert(workspaceInvitations)
      .values({
        workspaceId,
        email,
        role,
        tokenHash,
        invitedByUserId,
        expiresAt,
      })
      .returning();
    return inv;
  },

  async listInvitations(workspaceId, executor = db) {
    return executor
      .select({
        invitation: workspaceInvitations,
        invitedBy: users,
      })
      .from(workspaceInvitations)
      .innerJoin(users, eq(workspaceInvitations.invitedByUserId, users.id))
      .where(eq(workspaceInvitations.workspaceId, workspaceId))
      .orderBy(desc(workspaceInvitations.createdAt));
  },

  async findInvitationById(workspaceId, invitationId, executor = db) {
    const [inv] = await executor
      .select()
      .from(workspaceInvitations)
      .where(
        and(
          eq(workspaceInvitations.id, invitationId),
          eq(workspaceInvitations.workspaceId, workspaceId)
        )
      )
      .limit(1);
    return inv || null;
  },

  async findInvitationByTokenHash(tokenHash, executor = db) {
    const [row] = await executor
      .select({
        invitation: workspaceInvitations,
        workspace: workspaces,
      })
      .from(workspaceInvitations)
      .innerJoin(workspaces, eq(workspaceInvitations.workspaceId, workspaces.id))
      .where(eq(workspaceInvitations.tokenHash, tokenHash))
      .limit(1);
    return row || null;
  },

  async updateInvitationToken(invitationId, { tokenHash, expiresAt }, executor = db) {
    const [updated] = await executor
      .update(workspaceInvitations)
      .set({ tokenHash, expiresAt })
      .where(eq(workspaceInvitations.id, invitationId))
      .returning();
    return updated || null;
  },

  async revokeInvitation(workspaceId, invitationId, executor = db) {
    const [updated] = await executor
      .update(workspaceInvitations)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(workspaceInvitations.id, invitationId),
          eq(workspaceInvitations.workspaceId, workspaceId)
        )
      )
      .returning();
    return updated || null;
  },

  async markInvitationAccepted(invitationId, executor = db) {
    const [updated] = await executor
      .update(workspaceInvitations)
      .set({ acceptedAt: new Date() })
      .where(eq(workspaceInvitations.id, invitationId))
      .returning();
    return updated || null;
  },
};
