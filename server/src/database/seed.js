import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { env } from '../config/env.js';
import { logger } from '../common/logger/logger.js';
import { db, pool } from './db.js';
import { users, workspaceMembers, workspaces } from './schema/index.js';

const DEMO_OWNER_EMAIL = 'owner@tarunaone.local';
const DEMO_OWNER_PASSWORD = 'DemoOwner#2026';
const DEMO_WORKSPACE_SLUG = 'taruna-demo-workspace';

async function seed() {
  if (env.isProd) {
    throw new Error('Development seed must not be run in production');
  }

  logger.info('Running idempotent development seed...');

  let [owner] = await db.select().from(users).where(eq(users.email, DEMO_OWNER_EMAIL)).limit(1);

  if (!owner) {
    const passwordHash = await bcrypt.hash(DEMO_OWNER_PASSWORD, 12);
    [owner] = await db
      .insert(users)
      .values({
        name: 'Aarav Sharma',
        email: DEMO_OWNER_EMAIL,
        passwordHash,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      })
      .returning();
    logger.info('Seeded demo owner user', { email: DEMO_OWNER_EMAIL });
  }

  let [workspace] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.slug, DEMO_WORKSPACE_SLUG))
    .limit(1);

  if (!workspace) {
    workspace = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(workspaces)
        .values({
          name: 'Taruna Demo Studio',
          slug: DEMO_WORKSPACE_SLUG,
          businessType: 'Consulting & Services',
          timezone: 'Asia/Kolkata',
          currency: 'INR',
          ownerId: owner.id,
        })
        .returning();

      await tx.insert(workspaceMembers).values({
        workspaceId: created.id,
        userId: owner.id,
        role: 'OWNER',
        status: 'ACTIVE',
      });

      return created;
    });
    logger.info('Seeded demo workspace and OWNER membership', { slug: DEMO_WORKSPACE_SLUG });
  }

  logger.info('Development seed complete');
}

seed()
  .catch((err) => {
    logger.error('Seed failed', { message: err.message });
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
