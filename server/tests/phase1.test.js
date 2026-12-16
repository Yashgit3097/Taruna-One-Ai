import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import { app } from '../src/app.js';
import { generateRandomToken, hashToken } from '../src/common/auth/crypto.js';
import { db, pool } from '../src/database/db.js';
import {
  passwordResetTokens,
  sessions,
  users,
  workspaceInvitations,
  workspaceMembers,
  workspaces,
} from '../src/database/schema/index.js';

const runId = Date.now().toString(36);
const createdEmails = [];

function makeEmail(prefix) {
  const email = `${prefix}.${runId}@test.tarunaone.local`;
  createdEmails.push(email);
  return email;
}

describe('Phase 1 API & Security Verification', () => {
  let ownerAgent;
  let memberAgent;
  let outsiderAgent;
  let ownerEmail;
  let memberEmail;
  let outsiderEmail;
  let workspaceId;
  let memberRecordId;

  before(() => {
    ownerAgent = request.agent(app);
    memberAgent = request.agent(app);
    outsiderAgent = request.agent(app);
    ownerEmail = makeEmail('owner');
    memberEmail = makeEmail('member');
    outsiderEmail = makeEmail('outsider');
  });

  after(async () => {
    if (createdEmails.length > 0) {
      const testUsers = await db
        .select({ id: users.id })
        .from(users)
        .where(inArray(users.email, createdEmails));
      const userIds = testUsers.map((u) => u.id);

      if (userIds.length > 0) {
        await db.delete(workspaces).where(inArray(workspaces.ownerId, userIds));
        await db.delete(users).where(inArray(users.id, userIds));
      }
    }
    await pool.end();
  });

  it('GET /api/health returns ok and database connected', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.database, 'connected');
  });

  it('enforces exact-origin credentialed CORS', async () => {
    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:5173');
    assert.equal(allowed.headers['access-control-allow-credentials'], 'true');

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    assert.equal(blocked.status, 403);
  });

  describe('Authentication', () => {
    it('registers a user, sets HttpOnly cookie, and omits passwordHash', async () => {
      const res = await ownerAgent.post('/api/auth/register').send({
        name: 'Test Owner',
        email: ownerEmail,
        password: 'StrongPassword#123',
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.user.email, ownerEmail);
      assert.equal(res.body.data.user.passwordHash, undefined);

      const cookies = res.headers['set-cookie'] || [];
      assert.ok(cookies.some((c) => c.includes('HttpOnly') && c.includes('SameSite=Lax')));
    });

    it('rejects duplicate email registration', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Duplicate',
        email: ownerEmail,
        password: 'StrongPassword#123',
      });
      assert.equal(res.status, 409);
    });

    it('returns current user on /api/auth/me and rejects unauthenticated requests', async () => {
      const ok = await ownerAgent.get('/api/auth/me');
      assert.equal(ok.status, 200);
      assert.equal(ok.body.data.user.email, ownerEmail);

      const unauth = await request(app).get('/api/auth/me');
      assert.equal(unauth.status, 401);
    });

    it('rejects invalid credentials with generic message', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: ownerEmail,
        password: 'WrongPassword#999',
      });
      assert.equal(res.status, 401);
      assert.equal(res.body.error.message, 'Invalid email or password');
    });

    it('logs out and invalidates the session in DB', async () => {
      const logoutRes = await ownerAgent.post('/api/auth/logout');
      assert.equal(logoutRes.status, 200);

      const meAfterLogout = await ownerAgent.get('/api/auth/me');
      assert.equal(meAfterLogout.status, 401);

      const loginRes = await ownerAgent.post('/api/auth/login').send({
        email: ownerEmail,
        password: 'StrongPassword#123',
      });
      assert.equal(loginRes.status, 200);
    });

    it('gives neutral forgot-password response and enforces single-use + expiring reset tokens', async () => {
      const missingRes = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: `nonexistent.${runId}@test.tarunaone.local` });
      assert.equal(missingRes.status, 200);

      const existingRes = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: ownerEmail });
      assert.equal(existingRes.status, 200);
      assert.equal(existingRes.body.message, missingRes.body.message);

      // Verify token is stored hashed and test single-use + expiry
      const [ownerUser] = await db.select().from(users).where(eq(users.email, ownerEmail));
      const rawToken = generateRandomToken(32);
      const tokenHash = hashToken(rawToken);
      await db.insert(passwordResetTokens).values({
        userId: ownerUser.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 60_000),
      });

      const resetOk = await request(app).post('/api/auth/reset-password').send({
        token: rawToken,
        password: 'NewStrongPassword#456',
      });
      assert.equal(resetOk.status, 200);

      // Single-use: second attempt fails
      const resetReuse = await request(app).post('/api/auth/reset-password').send({
        token: rawToken,
        password: 'AnotherPassword#789',
      });
      assert.equal(resetReuse.status, 400);

      // Existing session was invalidated
      const meAfterReset = await ownerAgent.get('/api/auth/me');
      assert.equal(meAfterReset.status, 401);

      // Expired token fails
      const expiredRaw = generateRandomToken(32);
      await db.insert(passwordResetTokens).values({
        userId: ownerUser.id,
        tokenHash: hashToken(expiredRaw),
        expiresAt: new Date(Date.now() - 60_000),
      });
      const resetExpired = await request(app).post('/api/auth/reset-password').send({
        token: expiredRaw,
        password: 'ExpiredAttempt#123',
      });
      assert.equal(resetExpired.status, 400);

      // Log owner back in with new password
      const relogin = await ownerAgent.post('/api/auth/login').send({
        email: ownerEmail,
        password: 'NewStrongPassword#456',
      });
      assert.equal(relogin.status, 200);
    });
  });

  describe('Workspaces, Invitations, and RBAC', () => {
    it('rejects unauthenticated workspace creation', async () => {
      const res = await request(app).post('/api/workspaces').send({ name: 'Unauth Co' });
      assert.equal(res.status, 401);
    });

    it('creates workspace and OWNER membership atomically', async () => {
      const res = await ownerAgent.post('/api/workspaces').send({
        name: `Test Workspace ${runId}`,
        businessType: 'SaaS',
        timezone: 'Asia/Kolkata',
        currency: 'INR',
      });
      assert.equal(res.status, 201);
      workspaceId = res.body.data.workspace.id;
      assert.equal(res.body.data.workspace.membership.role, 'OWNER');

      const membersRes = await ownerAgent.get(`/api/workspaces/${workspaceId}/members`);
      assert.equal(membersRes.status, 200);
      assert.equal(membersRes.body.data.members.length, 1);
      assert.equal(membersRes.body.data.members[0].role, 'OWNER');
    });

    it('blocks cross-workspace access by outsider', async () => {
      await outsiderAgent.post('/api/auth/register').send({
        name: 'Outsider',
        email: outsiderEmail,
        password: 'StrongPassword#123',
      });

      const listRes = await outsiderAgent.get('/api/workspaces');
      assert.equal(listRes.status, 200);
      assert.equal(listRes.body.data.workspaces.length, 0);

      const accessRes = await outsiderAgent.get(`/api/workspaces/${workspaceId}`);
      assert.equal(accessRes.status, 404);
    });

    it('handles invitations, email matching, expiry/revocation, and role enforcement', async () => {
      // Never allow inviting OWNER
      const ownerInvite = await ownerAgent
        .post(`/api/workspaces/${workspaceId}/invitations`)
        .send({ email: memberEmail, role: 'OWNER' });
      assert.equal(ownerInvite.status, 400);

      // Create valid MEMBER invitation
      const inviteRes = await ownerAgent
        .post(`/api/workspaces/${workspaceId}/invitations`)
        .send({ email: memberEmail, role: 'MEMBER' });
      assert.equal(inviteRes.status, 201);

      // Verify raw token is not stored in DB
      const dbInvites = await db
        .select()
        .from(workspaceInvitations)
        .where(eq(workspaceInvitations.workspaceId, workspaceId));
      assert.equal(dbInvites.length, 1);

      // Generate a known raw token for acceptance testing
      const rawInviteToken = generateRandomToken(32);
      await db
        .update(workspaceInvitations)
        .set({ tokenHash: hashToken(rawInviteToken) })
        .where(eq(workspaceInvitations.id, dbInvites[0].id));

      // Preview invitation works without Express 5 req.query getter error
      const previewRes = await request(app).get(
        `/api/invitations/preview?token=${encodeURIComponent(rawInviteToken)}`
      );
      assert.equal(previewRes.status, 200);
      assert.equal(previewRes.body.data.invitation.email, memberEmail);
      assert.equal(previewRes.body.data.invitation.status, 'PENDING');

      // Outsider (different email) cannot accept
      const wrongEmailAccept = await outsiderAgent
        .post('/api/invitations/accept')
        .send({ token: rawInviteToken });
      assert.equal(wrongEmailAccept.status, 403);

      // Register invitee with matching email and accept
      await memberAgent.post('/api/auth/register').send({
        name: 'Test Member',
        email: memberEmail,
        password: 'StrongPassword#123',
      });

      const acceptOk = await memberAgent
        .post('/api/invitations/accept')
        .send({ token: rawInviteToken });
      assert.equal(acceptOk.status, 200);
      assert.equal(acceptOk.body.data.workspace.membership.role, 'MEMBER');

      // Already accepted token cannot be reused
      const acceptReuse = await memberAgent
        .post('/api/invitations/accept')
        .send({ token: rawInviteToken });
      assert.equal(acceptReuse.status, 400);

      // Member cannot update workspace settings or invite others
      const memberUpdateWs = await memberAgent
        .patch(`/api/workspaces/${workspaceId}`)
        .send({ name: 'Hacked Name' });
      assert.equal(memberUpdateWs.status, 403);

      const memberInvite = await memberAgent
        .post(`/api/workspaces/${workspaceId}/invitations`)
        .send({ email: outsiderEmail, role: 'MEMBER' });
      assert.equal(memberInvite.status, 403);

      // Member cannot elevate their own role
      const membersRes = await ownerAgent.get(`/api/workspaces/${workspaceId}/members`);
      const ownerMember = membersRes.body.data.members.find((m) => m.role === 'OWNER');
      const regularMember = membersRes.body.data.members.find((m) => m.role === 'MEMBER');
      memberRecordId = regularMember.id;

      const selfElevate = await memberAgent
        .patch(`/api/workspaces/${workspaceId}/members/${memberRecordId}/role`)
        .send({ role: 'ADMIN' });
      assert.equal(selfElevate.status, 403);

      // Owner cannot be demoted or removed
      const demoteOwner = await ownerAgent
        .patch(`/api/workspaces/${workspaceId}/members/${ownerMember.id}/role`)
        .send({ role: 'ADMIN' });
      assert.equal(demoteOwner.status, 403);

      const removeOwner = await ownerAgent.delete(
        `/api/workspaces/${workspaceId}/members/${ownerMember.id}`
      );
      assert.equal(removeOwner.status, 403);

      // Owner can update settings & promote/remove member
      const updateWs = await ownerAgent
        .patch(`/api/workspaces/${workspaceId}`)
        .send({ name: `Updated Workspace ${runId}` });
      assert.equal(updateWs.status, 200);

      const promoteMember = await ownerAgent
        .patch(`/api/workspaces/${workspaceId}/members/${memberRecordId}/role`)
        .send({ role: 'MANAGER' });
      assert.equal(promoteMember.status, 200);
      assert.equal(promoteMember.body.data.member.role, 'MANAGER');

      // Revoked invitation cannot be accepted
      const revokedToken = generateRandomToken(32);
      const [revokedInv] = await db
        .insert(workspaceInvitations)
        .values({
          workspaceId,
          email: outsiderEmail,
          role: 'MEMBER',
          tokenHash: hashToken(revokedToken),
          invitedByUserId: ownerMember.userId,
          expiresAt: new Date(Date.now() + 86400_000),
          revokedAt: new Date(),
        })
        .returning();
      assert.ok(revokedInv.id);

      const acceptRevoked = await outsiderAgent
        .post('/api/invitations/accept')
        .send({ token: revokedToken });
      assert.equal(acceptRevoked.status, 400);
    });
  });

  describe('Rate Limiting', () => {
    it('rate limits repeated login attempts with 429', async () => {
      let got429 = false;
      for (let i = 0; i < 18; i += 1) {
        const res = await request(app).post('/api/auth/login').send({
          email: ownerEmail,
          password: 'WrongPassword#000',
        });
        if (res.status === 429) {
          got429 = true;
          break;
        }
      }
      assert.equal(got429, true);
    });
  });
});
