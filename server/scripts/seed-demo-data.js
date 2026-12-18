import { eq, inArray } from 'drizzle-orm';
import { pathToFileURL } from 'node:url';
import { db, pool } from '../src/database/db.js';
import {
  automationExecutions,
  communicationChannels,
  communicationMessages,
  contacts,
  conversations,
  crmActivities,
  leads,
  quotations,
  quotationTemplates,
  tasks,
  users,
  workspaceAutomationRules,
  workspaceMembers,
  workspaces,
  workspaceSavedReports,
} from '../src/database/schema/index.js';
import { seedAutomationAndAnalyticsForWorkspace } from './demoData/seedAutomation.js';
import { seedCommunicationsForWorkspace } from './demoData/seedCommunications.js';
import { seedCrmForWorkspace } from './demoData/seedCrm.js';
import {
  assertSafeSeedEnvironment,
  createStatsTracker,
  DEMO_USER_EMAILS,
  DEMO_WORKSPACE_SLUGS,
} from './demoData/seedHelpers.js';
import { seedQuotationsForWorkspace } from './demoData/seedQuotations.js';
import { seedDemoUsersAndWorkspaces } from './demoData/seedUsers.js';

export async function runDemoSeed(options = {}) {
  const {
    nodeEnv = process.env.NODE_ENV,
    isProd = false,
    allowDemoSeed = process.env.ALLOW_DEMO_SEED,
    databaseUrl = process.env.DATABASE_URL,
    argv = process.argv,
    password = process.env.DEMO_SEED_PASSWORD,
    quiet = false,
  } = options;

  const { target, environment } = assertSafeSeedEnvironment({
    mode: 'seed',
    nodeEnv,
    isProd,
    allowDemoSeed,
    databaseUrl,
    argv,
    demoPassword: password,
  });

  if (!quiet) {
    console.log(`\nTarget Database: ${target.database} (${target.host}:${target.port})`);
    console.log(`Environment: ${environment}`);
    console.log('External Integrations: MOCKED / SAFE MODE (no live emails or WhatsApp sends)\n');
  }

  const stats = createStatsTracker();
  const { userMap, seededWorkspaces } = await seedDemoUsersAndWorkspaces({ password, stats });

  for (const item of seededWorkspaces) {
    const { seededContacts, seededLeads } = await seedCrmForWorkspace({
      ...item,
      userMap,
      stats,
    });
    await seedQuotationsForWorkspace({
      ...item,
      userMap,
      seededContacts,
      seededLeads,
      stats,
    });
    await seedAutomationAndAnalyticsForWorkspace({
      ...item,
      userMap,
      seededLeads,
      stats,
    });
    await seedCommunicationsForWorkspace({
      ...item,
      userMap,
      seededContacts,
      seededLeads,
      stats,
    });
  }

  const summary = stats.getSummary();
  if (!quiet) {
    console.log('=== DEMO DATA SEED COMPLETED ===');
    for (const ws of summary.workspaces) {
      console.log(`\nWorkspace: ${ws.name} (${ws.slug})`);
      console.log(`  Memberships: ${ws.users}`);
      console.log(`  Contacts: ${ws.contacts}`);
      console.log(`  Leads: ${ws.leads}`);
      console.log(`  CRM Activities: ${ws.activities}`);
      console.log(`  Tasks: ${ws.tasks}`);
      console.log(`  Quotations: ${ws.quotations} (Custom Visual Templates: ${ws.quotationTemplates})`);
      console.log(`  Conversations: ${ws.conversations} (Messages: ${ws.messages})`);
      console.log(`  Workflows: ${ws.workflows} (Executions: ${ws.executions})`);
      console.log(`  Saved Reports: ${ws.reports}`);
    }
    console.log('\nTotals:', summary.totals);
    console.log('Demo Login Emails:', Object.values(DEMO_USER_EMAILS).join(', '));
    console.log('Command: npm run seed:demo\n');
  }

  return { target, environment, summary, seededWorkspaces };
}

export async function verifyDemoSeed(options = {}) {
  const {
    nodeEnv = process.env.NODE_ENV,
    isProd = false,
    allowDemoSeed = process.env.ALLOW_DEMO_SEED,
    databaseUrl = process.env.DATABASE_URL,
    argv = process.argv,
    quiet = false,
  } = options;

  const { target, environment } = assertSafeSeedEnvironment({
    mode: 'verify',
    nodeEnv,
    isProd,
    allowDemoSeed,
    databaseUrl,
    argv,
  });

  const demoWorkspaces = await db
    .select()
    .from(workspaces)
    .where(inArray(workspaces.slug, DEMO_WORKSPACE_SLUGS));

  const issues = [];
  if (demoWorkspaces.length !== DEMO_WORKSPACE_SLUGS.length) {
    issues.push(`Expected ${DEMO_WORKSPACE_SLUGS.length} demo workspaces, found ${demoWorkspaces.length}`);
  }

  const report = [];
  for (const ws of demoWorkspaces) {
    const [
      wsContacts,
      wsLeads,
      wsActivities,
      wsTasks,
      wsQuotes,
      wsTpls,
      wsConvs,
      wsMsgs,
      wsWorkflows,
      wsExecs,
      wsReports,
      wsChannels,
    ] = await Promise.all([
      db.select().from(contacts).where(eq(contacts.workspaceId, ws.id)),
      db.select().from(leads).where(eq(leads.workspaceId, ws.id)),
      db.select().from(crmActivities).where(eq(crmActivities.workspaceId, ws.id)),
      db.select().from(tasks).where(eq(tasks.workspaceId, ws.id)),
      db.select().from(quotations).where(eq(quotations.workspaceId, ws.id)),
      db.select().from(quotationTemplates).where(eq(quotationTemplates.workspaceId, ws.id)),
      db.select().from(conversations).where(eq(conversations.workspaceId, ws.id)),
      db.select().from(communicationMessages).where(eq(communicationMessages.workspaceId, ws.id)),
      db.select().from(workspaceAutomationRules).where(eq(workspaceAutomationRules.workspaceId, ws.id)),
      db.select().from(automationExecutions).where(eq(automationExecutions.workspaceId, ws.id)),
      db.select().from(workspaceSavedReports).where(eq(workspaceSavedReports.workspaceId, ws.id)),
      db.select().from(communicationChannels).where(eq(communicationChannels.workspaceId, ws.id)),
    ]);

    const contactIds = new Set(wsContacts.map((c) => c.id));
    const leadIds = new Set(wsLeads.map((l) => l.id));
    const convIds = new Set(wsConvs.map((c) => c.id));
    const ruleIds = new Set(wsWorkflows.map((r) => r.id));

    for (const l of wsLeads) {
      if (l.contactId && !contactIds.has(l.contactId)) {
        issues.push(`Lead ${l.id} references cross-workspace/missing contact ${l.contactId}`);
      }
    }
    for (const q of wsQuotes) {
      if (q.contactId && !contactIds.has(q.contactId)) {
        issues.push(`Quotation ${q.id} references invalid contact ${q.contactId}`);
      }
      if (q.leadId && !leadIds.has(q.leadId)) {
        issues.push(`Quotation ${q.id} references invalid lead ${q.leadId}`);
      }
    }
    for (const m of wsMsgs) {
      if (!convIds.has(m.conversationId)) {
        issues.push(`Message ${m.id} references invalid conversation ${m.conversationId}`);
      }
    }
    for (const ex of wsExecs) {
      if (!ruleIds.has(ex.ruleId)) {
        issues.push(`Execution ${ex.id} references invalid workflow ${ex.ruleId}`);
      }
    }
    for (const wf of wsWorkflows) {
      if (wf.isActive) {
        issues.push(`Workflow ${wf.id} in ${ws.slug} is unexpectedly active in safe mode`);
      }
    }
    for (const ch of wsChannels) {
      if (ch.encryptedSecrets !== null) {
        issues.push(`Channel ${ch.id} in ${ws.slug} unexpectedly has secrets stored`);
      }
    }

    report.push({
      slug: ws.slug,
      name: ws.name,
      contacts: wsContacts.length,
      leads: wsLeads.length,
      activities: wsActivities.length,
      tasks: wsTasks.length,
      quotations: wsQuotes.length,
      templates: wsTpls.length,
      conversations: wsConvs.length,
      messages: wsMsgs.length,
      workflows: wsWorkflows.length,
      executions: wsExecs.length,
      reports: wsReports.length,
    });
  }

  if (!quiet) {
    console.log(`\n=== DEMO SEED VERIFICATION (${target.database} / ${environment}) ===`);
    console.table(report);
    if (issues.length > 0) {
      console.error('Integrity Issues Found:', issues);
    } else {
      console.log('Integrity Check: PASSED (0 foreign-key or isolation issues)');
    }
  }

  return { ok: issues.length === 0, issues, report };
}

export async function resetDemoSeed(options = {}) {
  const {
    nodeEnv = process.env.NODE_ENV,
    isProd = false,
    allowDemoSeed = process.env.ALLOW_DEMO_SEED,
    allowDemoReset = process.env.ALLOW_DEMO_RESET,
    databaseUrl = process.env.DATABASE_URL,
    argv = process.argv,
    quiet = false,
  } = options;

  const { target, environment } = assertSafeSeedEnvironment({
    mode: 'reset',
    nodeEnv,
    isProd,
    allowDemoSeed,
    allowDemoReset,
    databaseUrl,
    argv,
  });

  const demoWorkspaces = await db
    .select()
    .from(workspaces)
    .where(inArray(workspaces.slug, DEMO_WORKSPACE_SLUGS));

  if (!quiet) {
    console.log(`\nTarget Database: ${target.database} (${environment})`);
    console.log(
      'Demo workspaces scheduled for removal:',
      demoWorkspaces.map((w) => `${w.name} (${w.slug})`).join(', ') || 'None'
    );
  }

  const removedSlugs = [];
  for (const ws of demoWorkspaces) {
    await db.delete(workspaces).where(eq(workspaces.id, ws.id));
    removedSlugs.push(ws.slug);
  }

  // Delete demo-only users ONLY if they belong to no remaining non-demo workspaces
  const demoEmails = Object.values(DEMO_USER_EMAILS);
  const demoUsers = await db.select().from(users).where(inArray(users.email, demoEmails));
  const removedUsers = [];
  for (const u of demoUsers) {
    const remainingMemberships = await db
      .select()
      .from(workspaceMembers)
      .where(eq(workspaceMembers.userId, u.id));
    if (remainingMemberships.length === 0) {
      await db.delete(users).where(eq(users.id, u.id));
      removedUsers.push(u.email);
    }
  }

  if (!quiet) {
    console.log(`Removed demo workspaces: ${removedSlugs.length}`);
    console.log(`Removed demo users: ${removedUsers.length}`);
  }

  return { removedSlugs, removedUsers };
}

async function main() {
  const args = process.argv.slice(2);
  try {
    if (args.includes('--verify')) {
      const res = await verifyDemoSeed();
      if (!res.ok) process.exitCode = 1;
    } else if (args.includes('--confirm-reset')) {
      await resetDemoSeed();
    } else {
      await runDemoSeed();
    }
  } catch (err) {
    console.error('Demo seed error:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

const isCli =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  main();
}
