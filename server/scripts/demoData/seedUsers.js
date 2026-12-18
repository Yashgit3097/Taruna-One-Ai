import bcrypt from 'bcryptjs';
import { and, eq } from 'drizzle-orm';
import { normalizeEmail } from '../../src/common/auth/crypto.js';
import { MEMBER_STATUS, ROLES } from '../../src/common/auth/permissions.js';
import { db } from '../../src/database/db.js';
import { users, workspaceMembers, workspaces } from '../../src/database/schema/index.js';
import { getStarterProfile } from '../../src/modules/crmConfig/constants/industryProfiles.js';
import { crmConfigService } from '../../src/modules/crmConfig/services/crmConfigService.js';
import { quotationTemplateService } from '../../src/modules/quotations/services/quotationTemplateService.js';
import { DEMO_WORKSPACES } from './industryData.js';
import { DEMO_USER_EMAILS } from './seedHelpers.js';

const BCRYPT_ROUNDS = 12;

const DEMO_USERS_SPEC = [
  { key: 'owner', name: 'Demo Owner', email: DEMO_USER_EMAILS.owner, phone: '+91-98000-00001' },
  { key: 'manager', name: 'Demo Manager', email: DEMO_USER_EMAILS.manager, phone: '+91-98000-00002' },
  { key: 'sales', name: 'Demo Sales Executive', email: DEMO_USER_EMAILS.sales, phone: '+91-98000-00003' },
  { key: 'member', name: 'Demo Member', email: DEMO_USER_EMAILS.member, phone: '+91-98000-00004' },
];

export async function seedDemoUsersAndWorkspaces({ password, stats }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const userMap = {};

  for (const spec of DEMO_USERS_SPEC) {
    const email = normalizeEmail(spec.email);
    const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing) {
      userMap[spec.key] = existing;
    } else {
      const [created] = await db
        .insert(users)
        .values({
          name: spec.name,
          email,
          passwordHash,
          phone: spec.phone,
          emailVerifiedAt: new Date(),
          status: 'ACTIVE',
        })
        .returning();
      userMap[spec.key] = created;
    }
  }

  const seededWorkspaces = [];

  for (const wsSpec of DEMO_WORKSPACES) {
    let [ws] = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.slug, wsSpec.slug))
      .limit(1);

    const wsOutcome = ws ? 'reused' : 'created';
    if (!ws) {
      [ws] = await db
        .insert(workspaces)
        .values({
          name: wsSpec.name,
          slug: wsSpec.slug,
          businessType: wsSpec.businessType,
          timezone: wsSpec.timezone,
          currency: wsSpec.currency,
          ownerId: userMap.owner.id,
        })
        .returning();
    }

    const membershipRoles = [
      { user: userMap.owner, role: ROLES.OWNER },
      { user: userMap.manager, role: ROLES.MANAGER },
      { user: userMap.sales, role: ROLES.MEMBER },
      { user: userMap.member, role: ROLES.MEMBER },
    ];

    for (const m of membershipRoles) {
      const [existingMem] = await db
        .select()
        .from(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.workspaceId, ws.id),
            eq(workspaceMembers.userId, m.user.id)
          )
        )
        .limit(1);
      if (!existingMem) {
        await db.insert(workspaceMembers).values({
          workspaceId: ws.id,
          userId: m.user.id,
          role: m.role,
          status: MEMBER_STATUS.ACTIVE,
        });
        stats.record(wsSpec.slug, wsSpec.name, 'users', 'created');
      } else {
        stats.record(wsSpec.slug, wsSpec.name, 'users', 'reused');
      }
    }

    // Apply official industry starter CRM configuration
    const starter = getStarterProfile(wsSpec.industryKey);
    await crmConfigService.approveSetup({
      workspaceId: ws.id,
      proposal: {
        industryKey: starter.industryKey,
        businessType: wsSpec.businessType,
        businessDescription: wsSpec.businessDescription,
        productsOrServices: wsSpec.productsOrServices,
        terminology: starter.terminology,
        pricingConfig: starter.pricingConfig,
        aiContext: starter.aiContext,
        contactFields: starter.contactFields,
        leadFields: starter.leadFields,
        quotationFields: starter.quotationFields,
        leadStages: starter.leadStages,
        activityTypes: starter.activityTypes,
      },
    });

    // Ensure built-in quotation templates exist for this workspace
    await quotationTemplateService.ensureBuiltInTemplates({
      workspace: ws,
      actorUserId: userMap.owner.id,
    });

    if (wsOutcome === 'created') {
      stats.record(wsSpec.slug, wsSpec.name, null, 'created');
    } else {
      stats.record(wsSpec.slug, wsSpec.name, null, 'reused');
    }

    seededWorkspaces.push({ wsSpec, workspace: ws });
  }

  return { userMap, seededWorkspaces };
}
