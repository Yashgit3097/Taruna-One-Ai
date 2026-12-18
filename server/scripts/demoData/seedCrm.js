import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../../src/database/db.js';
import { contacts, crmActivities, leads, tasks } from '../../src/database/schema/index.js';
import { crmConfigService } from '../../src/modules/crmConfig/services/crmConfigService.js';
import { buildDemoDateBucket } from './industryData.js';
import { daysAgo, daysFromNow, todayAt } from './seedHelpers.js';

const LEAD_SOURCES = ['Website', 'Referral', 'LinkedIn', 'Trade Event', 'Inbound Call', 'Partner'];

export async function seedCrmForWorkspace({ wsSpec, workspace, userMap, stats }) {
  const assignees = [userMap.owner.id, userMap.manager.id, userMap.sales.id, userMap.member.id];
  const cfg = await crmConfigService.getWorkspaceConfig(workspace.id);
  const activityTypes = cfg.activityTypes || [];

  // 1. Seed 20 Contacts idempotently
  const seededContacts = [];
  for (let i = 0; i < wsSpec.companies.length; i += 1) {
    const c = wsSpec.companies[i];
    const email = `${c.first.toLowerCase().replace(/[^a-z0-9]/g, '')}.${c.last.toLowerCase().replace(/[^a-z0-9]/g, '')}@${wsSpec.slug}.test`;

    const [existing] = await db
      .select()
      .from(contacts)
      .where(and(eq(contacts.workspaceId, workspace.id), eq(contacts.email, email)))
      .limit(1);

    if (existing) {
      seededContacts.push(existing);
      stats.record(wsSpec.slug, wsSpec.name, 'contacts', 'reused');
      continue;
    }

    const createdAt = daysAgo(88 - (i % 15) * 4, 9 + (i % 6), 10);
    const [created] = await db
      .insert(contacts)
      .values({
        workspaceId: workspace.id,
        firstName: c.first,
        lastName: c.last,
        companyName: c.company,
        email,
        phone: `+91-98${String(10000000 + i * 13791).slice(0, 8)}`,
        jobTitle: c.title,
        contactType: i % 5 === 0 ? 'COMPANY' : 'PERSON',
        city: c.city,
        state: c.state,
        country: 'India',
        address: `${10 + i} Business Avenue, ${c.city}`,
        description: `Demo CRM contact for ${c.company} (${wsSpec.industryKey})`,
        tags: [wsSpec.industryKey.toLowerCase(), i % 2 === 0 ? 'priority-account' : 'inbound'],
        customFields: wsSpec.buildContactCustomFields(i),
        assignedTo: assignees[i % assignees.length],
        createdBy: userMap.owner.id,
        createdAt,
        updatedAt: createdAt,
      })
      .returning();

    seededContacts.push(created);
    stats.record(wsSpec.slug, wsSpec.name, 'contacts', 'created');
  }

  // 2. Seed 26 Leads covering all pipeline stages & 10 required scenarios
  const leadScenarioTemplates = [
    { status: 'NEW', priority: 'MEDIUM', ageDays: 0, label: 'Inbound Web Enquiry' },
    { status: 'NEW', priority: 'URGENT', ageDays: 1, label: 'Urgent Requirement Kickoff' },
    { status: 'NEW', priority: 'HIGH', ageDays: 2, label: 'New Referral Opportunity' },
    { status: 'NEW', priority: 'LOW', ageDays: 14, label: 'Early Discovery (No Follow-up)' },
    { status: 'CONTACTED', priority: 'HIGH', ageDays: 3, label: 'Initial Scope Call' },
    { status: 'CONTACTED', priority: 'MEDIUM', ageDays: 9, label: 'Requirement Gathering' },
    { status: 'CONTACTED', priority: 'URGENT', ageDays: 16, label: 'Overdue Follow-up Escalation' },
    { status: 'CONTACTED', priority: 'LOW', ageDays: 25, label: 'Stale Inactive Enquiry' },
    { status: 'QUALIFIED', priority: 'HIGH', ageDays: 5, label: 'High-Value Qualified Deal' },
    { status: 'QUALIFIED', priority: 'URGENT', ageDays: 7, label: 'Fast-Track Technical Evaluation' },
    { status: 'QUALIFIED', priority: 'MEDIUM', ageDays: 19, label: 'Multi-Site Expansion' },
    { status: 'QUALIFIED', priority: 'HIGH', ageDays: 28, label: 'Stale Qualified Account' },
    { status: 'PROPOSAL', priority: 'HIGH', ageDays: 6, label: 'Quotation Awaiting Response' },
    { status: 'PROPOSAL', priority: 'URGENT', ageDays: 10, label: 'Commercial Proposal Review' },
    { status: 'PROPOSAL', priority: 'MEDIUM', ageDays: 21, label: 'Annual Contract Proposal' },
    { status: 'PROPOSAL', priority: 'HIGH', ageDays: 32, label: 'Revised Scope Proposal' },
    { status: 'NEGOTIATION', priority: 'URGENT', ageDays: 4, label: 'Final Pricing Negotiation' },
    { status: 'NEGOTIATION', priority: 'HIGH', ageDays: 12, label: 'SLA & Payment Terms Review' },
    { status: 'NEGOTIATION', priority: 'MEDIUM', ageDays: 24, label: 'Procurement Sign-off' },
    { status: 'WON', priority: 'HIGH', ageDays: 8, label: 'Signed Annual Engagement' },
    { status: 'WON', priority: 'HIGH', ageDays: 22, label: 'Enterprise Rollout Order' },
    { status: 'WON', priority: 'MEDIUM', ageDays: 45, label: 'Phase 1 Implementation Won' },
    { status: 'WON', priority: 'MEDIUM', ageDays: 70, label: 'Repeat Client Expansion Won' },
    { status: 'LOST', priority: 'LOW', ageDays: 15, label: 'Budget Deferred to Next FY' },
    { status: 'LOST', priority: 'MEDIUM', ageDays: 40, label: 'Selected Local Vendor' },
    { status: 'LOST', priority: 'LOW', ageDays: 65, label: 'Requirement Cancelled' },
  ];

  const seededLeads = [];
  for (let i = 0; i < leadScenarioTemplates.length; i += 1) {
    const tpl = leadScenarioTemplates[i];
    const contact = seededContacts[i % seededContacts.length];
    const title = `${contact.companyName} — ${tpl.label} #${i + 1}`;

    const [existing] = await db
      .select()
      .from(leads)
      .where(and(eq(leads.workspaceId, workspace.id), eq(leads.title, title)))
      .limit(1);

    if (existing) {
      seededLeads.push(existing);
      stats.record(wsSpec.slug, wsSpec.name, 'leads', 'reused');
      continue;
    }

    const createdAt = daysAgo(tpl.ageDays, 10 + (i % 5), 20);
    // Ensure contact createdAt <= lead createdAt
    const safeCreatedAt =
      createdAt.getTime() < new Date(contact.createdAt).getTime()
        ? new Date(new Date(contact.createdAt).getTime() + 60 * 60 * 1000)
        : createdAt;

    const [created] = await db
      .insert(leads)
      .values({
        workspaceId: workspace.id,
        title,
        contactId: contact.id,
        companyName: contact.companyName,
        email: contact.email,
        phone: contact.phone,
        source: LEAD_SOURCES[i % LEAD_SOURCES.length],
        status: tpl.status,
        estimatedValue: String(125000 + (i % 8) * 95000),
        priority: tpl.priority,
        assignedTo: assignees[i % assignees.length],
        expectedClosingDate:
          tpl.status === 'WON' || tpl.status === 'LOST'
            ? safeCreatedAt
            : daysFromNow(10 + (i % 20)),
        description: `Demo scenario lead (${tpl.label}) for ${wsSpec.name}`,
        customFields: wsSpec.buildLeadCustomFields(i),
        createdBy: userMap.owner.id,
        createdAt: safeCreatedAt,
        updatedAt: safeCreatedAt,
      })
      .returning();

    seededLeads.push(created);
    stats.record(wsSpec.slug, wsSpec.name, 'leads', 'created');
  }

  // 3. Seed 40+ historical CRM activities spread over 90 days
  const existingActivities = await db
    .select({ id: crmActivities.id })
    .from(crmActivities)
    .where(eq(crmActivities.workspaceId, workspace.id));

  if (existingActivities.length >= 40) {
    stats.record(wsSpec.slug, wsSpec.name, 'activities', 'reused', existingActivities.length);
  } else {
    const toCreate = 42 - existingActivities.length;
    for (let i = 0; i < toCreate; i += 1) {
      const lead = seededLeads[i % seededLeads.length];
      const actType = activityTypes[i % Math.max(1, activityTypes.length)];
      const actionType = actType?.activityKey || 'CALL';
      const label = actType?.label || 'Customer Call';
      const actDate = buildDemoDateBucket(i);
      const safeActDate =
        actDate.getTime() < new Date(lead.createdAt).getTime()
          ? new Date(new Date(lead.createdAt).getTime() + 30 * 60 * 1000)
          : actDate;

      await db.insert(crmActivities).values({
        workspaceId: workspace.id,
        entityType: i % 4 === 0 ? 'CONTACT' : 'LEAD',
        entityId: i % 4 === 0 ? lead.contactId : lead.id,
        actionType,
        actorUserId: assignees[i % assignees.length],
        summary: `${label}: Discussed ${lead.title} next milestones and commercial terms.`,
        metadata: { demoSeed: true, activityLabel: label },
        createdAt: safeActDate,
      });
      stats.record(wsSpec.slug, wsSpec.name, 'activities', 'created');
    }
  }

  // 4. Seed 30 Tasks (10 completed, 5 overdue incomplete, 5 due today, 5 upcoming, 2 cancelled, 3 general)
  const taskSpecs = [];
  for (let i = 0; i < 10; i += 1) {
    taskSpecs.push({
      title: `[Demo] Completed Follow-up #${i + 1}`,
      status: 'COMPLETED',
      priority: i % 2 === 0 ? 'HIGH' : 'MEDIUM',
      taskType: 'FOLLOW_UP',
      dueAt: daysAgo(3 + i * 3, 15, 0),
      completedAt: daysAgo(2 + i * 3, 17, 0),
      completionNote: 'Completed customer check-in and updated CRM next steps.',
      related: 'LEAD',
      idx: i,
    });
  }
  for (let i = 0; i < 5; i += 1) {
    taskSpecs.push({
      title: `[Demo] Overdue Follow-up #${i + 1}`,
      status: 'TODO',
      priority: i < 2 ? 'URGENT' : 'HIGH',
      taskType: 'FOLLOW_UP',
      dueAt: daysAgo(2 + i * 2, 11, 0),
      related: 'LEAD',
      idx: 10 + i,
    });
  }
  for (let i = 0; i < 5; i += 1) {
    taskSpecs.push({
      title: `[Demo] Due Today Call #${i + 1}`,
      status: i === 0 ? 'IN_PROGRESS' : 'TODO',
      priority: 'HIGH',
      taskType: 'CALL',
      dueAt: todayAt(14 + i, 0),
      related: 'LEAD',
      idx: 15 + i,
    });
  }
  for (let i = 0; i < 5; i += 1) {
    taskSpecs.push({
      title: `[Demo] Upcoming Review #${i + 1}`,
      status: 'TODO',
      priority: 'MEDIUM',
      taskType: 'MEETING',
      dueAt: daysFromNow(2 + i * 2, 11, 30),
      related: 'CONTACT',
      idx: 20 + i,
    });
  }
  for (let i = 0; i < 2; i += 1) {
    taskSpecs.push({
      title: `[Demo] Cancelled Meeting #${i + 1}`,
      status: 'CANCELLED',
      priority: 'LOW',
      taskType: 'MEETING',
      dueAt: daysAgo(5 + i, 16, 0),
      cancelledAt: daysAgo(6 + i, 10, 0),
      related: 'LEAD',
      idx: 25 + i,
    });
  }
  for (let i = 0; i < 3; i += 1) {
    taskSpecs.push({
      title: `[Demo] Internal Operations Task #${i + 1}`,
      status: i === 0 ? 'COMPLETED' : 'TODO',
      priority: 'MEDIUM',
      taskType: 'GENERAL',
      dueAt: i === 0 ? daysAgo(4, 12, 0) : daysFromNow(3 + i, 15, 0),
      completedAt: i === 0 ? daysAgo(4, 16, 0) : null,
      completionNote: i === 0 ? 'Internal team sync completed.' : null,
      related: 'NONE',
      idx: 27 + i,
    });
  }

  for (const t of taskSpecs) {
    const [existing] = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.workspaceId, workspace.id), eq(tasks.title, t.title), isNull(tasks.deletedAt)))
      .limit(1);

    if (existing) {
      stats.record(wsSpec.slug, wsSpec.name, 'tasks', 'reused');
      continue;
    }

    const lead = seededLeads[t.idx % seededLeads.length];
    const contact = seededContacts[t.idx % seededContacts.length];
    const createdAt = daysAgo(35 - (t.idx % 12) * 2, 9, 0);

    await db.insert(tasks).values({
      workspaceId: workspace.id,
      title: t.title,
      description: `Demo task for testing ${t.status} workflow in ${wsSpec.name}`,
      taskType: t.taskType,
      status: t.status,
      priority: t.priority,
      assignedTo: assignees[t.idx % assignees.length],
      createdBy: userMap.owner.id,
      relatedEntityType: t.related,
      relatedContactId:
        t.related === 'CONTACT' ? contact.id : t.related === 'LEAD' ? lead.contactId : null,
      relatedLeadId: t.related === 'LEAD' ? lead.id : null,
      dueAt: t.dueAt,
      reminderAt: t.dueAt,
      // Mark past/completed/cancelled reminders as processed so scheduler never spams duplicates
      reminderProcessedAt: t.dueAt <= new Date() ? t.dueAt : null,
      completedAt: t.completedAt || null,
      completedBy: t.completedAt ? assignees[t.idx % assignees.length] : null,
      completionNote: t.completionNote || null,
      cancelledAt: t.cancelledAt || null,
      createdAt,
      updatedAt: t.completedAt || t.cancelledAt || createdAt,
    });
    stats.record(wsSpec.slug, wsSpec.name, 'tasks', 'created');
  }

  return { seededContacts, seededLeads };
}
