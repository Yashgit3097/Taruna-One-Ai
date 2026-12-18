import { and, eq } from 'drizzle-orm';
import { db } from '../../src/database/db.js';
import {
  communicationChannels,
  communicationMessages,
  communicationTemplates,
  conversations,
} from '../../src/database/schema/index.js';
import { daysAgo } from './seedHelpers.js';

export async function seedCommunicationsForWorkspace({
  wsSpec,
  workspace,
  userMap,
  seededContacts,
  seededLeads,
  stats,
}) {
  const assignees = [userMap.owner.id, userMap.manager.id, userMap.sales.id, userMap.member.id];

  // 1. Seed disconnected/mocked channels (NO fake live tokens, NO external sends)
  const channelSpecs = [
    {
      channelType: 'EMAIL',
      provider: 'SMTP_WEBHOOK',
      displayName: `${wsSpec.name} Demo Email (Mocked)`,
      connectionConfig: { fromEmail: wsSpec.email, smtpHost: 'mock.smtp.test', smtpPort: 587 },
    },
    {
      channelType: 'WHATSAPP',
      provider: 'META_WHATSAPP_CLOUD',
      displayName: `${wsSpec.name} Demo WhatsApp (Mocked)`,
      connectionConfig: { phoneNumberId: `demo_${wsSpec.slug}`, verifyToken: 'demo-mock-only' },
    },
  ];

  const channelMap = {};
  for (const ch of channelSpecs) {
    let [existing] = await db
      .select()
      .from(communicationChannels)
      .where(
        and(
          eq(communicationChannels.workspaceId, workspace.id),
          eq(communicationChannels.displayName, ch.displayName)
        )
      )
      .limit(1);

    if (!existing) {
      [existing] = await db
        .insert(communicationChannels)
        .values({
          workspaceId: workspace.id,
          channelType: ch.channelType,
          provider: ch.provider,
          displayName: ch.displayName,
          connectionConfig: ch.connectionConfig,
          encryptedSecrets: null,
          connectionStatus: 'CONFIGURATION_REQUIRED',
          lastError: 'Demo mock channel — connect real credentials in Settings to send live messages.',
          createdBy: userMap.owner.id,
          updatedBy: userMap.owner.id,
        })
        .returning();
    }
    channelMap[ch.channelType] = existing;
  }

  // 2. Seed Communication Templates
  const tplSpecs = [
    {
      name: 'Quotation Follow-up Email',
      channelType: 'EMAIL',
      subject: 'Following up on your commercial quotation',
      body: 'Hi there, checking in to see if you have any questions on our proposal.',
    },
    {
      name: 'Quick WhatsApp Check-in',
      channelType: 'WHATSAPP',
      subject: null,
      body: 'Hello! Just following up on our discussion. Let us know a convenient time to connect.',
    },
  ];

  for (const tpl of tplSpecs) {
    const [existing] = await db
      .select()
      .from(communicationTemplates)
      .where(
        and(
          eq(communicationTemplates.workspaceId, workspace.id),
          eq(communicationTemplates.name, tpl.name)
        )
      )
      .limit(1);
    if (!existing) {
      await db.insert(communicationTemplates).values({
        workspaceId: workspace.id,
        name: tpl.name,
        channelType: tpl.channelType,
        subject: tpl.subject,
        body: tpl.body,
        variables: [],
        isActive: true,
        createdBy: userMap.owner.id,
        updatedBy: userMap.owner.id,
      });
    }
  }

  // 3. Seed 8 Conversations & 24 Messages (3 per conversation: INBOUND, INTERNAL_NOTE, OUTBOUND)
  const threadThemes = [
    { channel: 'EMAIL', status: 'OPEN', unread: 1, subject: 'Project Requirements & Timeline', inbound: 'Could you share an updated timeline and commercial estimate for Q2 rollout?', note: 'Internal: check resource availability with delivery lead before quoting.', outbound: 'Thanks for reaching out! We have prepared the initial scope and will share the formal quote shortly.' },
    { channel: 'WHATSAPP', status: 'OPEN', unread: 2, subject: null, inbound: 'Hi, we reviewed the proposal PDF. Can we discuss payment milestones?', note: 'Internal: manager approved 40/40/20 milestone split.', outbound: 'Sure! We can structure it into 3 milestones. Would tomorrow at 11 AM work for a quick call?' },
    { channel: 'EMAIL', status: 'PENDING', unread: 0, subject: 'Technical Specifications Clarification', inbound: 'Please confirm compatibility with our existing deployment standards.', note: 'Internal: engineering confirmed compliance.', outbound: 'Yes, full specification compliance is included in our standard deliverable.' },
    { channel: 'WHATSAPP', status: 'OPEN', unread: 1, subject: null, inbound: 'Can you share sample references from similar engagements?', note: 'Internal: attach anonymized case study only.', outbound: 'Sharing two relevant case studies from our recent work.' },
    { channel: 'EMAIL', status: 'CLOSED', unread: 0, subject: 'Meeting Confirmation', inbound: 'Confirmed for Thursday 3 PM IST.', note: 'Internal: calendar invite already sent.', outbound: 'Looking forward to speaking on Thursday at 3 PM IST.' },
    { channel: 'WHATSAPP', status: 'PENDING', unread: 0, subject: null, inbound: 'We need pricing for 2x volume as well.', note: 'Internal: calculate tiered discount.', outbound: 'Preparing the 2x volume tier pricing now and will update you today.' },
    { channel: 'EMAIL', status: 'OPEN', unread: 1, subject: 'Quotation Validity Extension', inbound: 'Our procurement board meets next week. Can you extend the quote validity by 10 days?', note: 'Internal: safe to extend validity by 10 days.', outbound: 'Certainly, we have extended the validity by 10 days for your procurement review.' },
    { channel: 'WHATSAPP', status: 'ARCHIVED', unread: 0, subject: null, inbound: 'Thank you for the prompt support!', note: 'Internal: closed positively.', outbound: 'Always happy to help. Reach out anytime!' },
  ];

  for (let i = 0; i < threadThemes.length; i += 1) {
    const t = threadThemes[i];
    const contact = seededContacts[i % seededContacts.length];
    const lead = seededLeads[i % seededLeads.length];
    const participantIdentifier = t.channel === 'EMAIL' ? contact.email : contact.phone;
    const participantName = `${contact.firstName} ${contact.lastName}`.trim();
    const externalThreadId = `demo-thread-${wsSpec.slug}-${i + 1}`;

    let [conv] = await db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.workspaceId, workspace.id),
          eq(conversations.externalThreadId, externalThreadId)
        )
      )
      .limit(1);

    if (conv) {
      stats.record(wsSpec.slug, wsSpec.name, 'conversations', 'reused');
    } else {
      const lastMsgAt = daysAgo(i, 15, 30);
      [conv] = await db
        .insert(conversations)
        .values({
          workspaceId: workspace.id,
          channelId: channelMap[t.channel].id,
          channelType: t.channel,
          contactId: contact.id,
          leadId: lead.id,
          assignedUserId: assignees[i % assignees.length],
          subject: t.subject,
          externalThreadId,
          participantIdentifier,
          participantName,
          status: t.status,
          unreadCount: t.unread,
          lastMessagePreview: t.outbound.slice(0, 140),
          lastMessageAt: lastMsgAt,
          createdAt: daysAgo(i + 1, 10, 0),
          updatedAt: lastMsgAt,
        })
        .returning();
      stats.record(wsSpec.slug, wsSpec.name, 'conversations', 'created');
    }

    const msgDefs = [
      { idx: 1, direction: 'INBOUND', body: t.inbound, deliveryStatus: 'SIMULATED', senderUserId: null, offsetHours: 0 },
      { idx: 2, direction: 'INTERNAL_NOTE', body: t.note, deliveryStatus: 'SIMULATED', senderUserId: assignees[i % assignees.length], offsetHours: 1 },
      { idx: 3, direction: 'OUTBOUND', body: t.outbound, deliveryStatus: 'SIMULATED', senderUserId: assignees[i % assignees.length], offsetHours: 2 },
    ];

    for (const m of msgDefs) {
      const providerMessageId = `demo-${wsSpec.slug}-t${i + 1}-m${m.idx}`;
      const [existingMsg] = await db
        .select({ id: communicationMessages.id })
        .from(communicationMessages)
        .where(
          and(
            eq(communicationMessages.workspaceId, workspace.id),
            eq(communicationMessages.providerMessageId, providerMessageId)
          )
        )
        .limit(1);

      if (existingMsg) {
        stats.record(wsSpec.slug, wsSpec.name, 'messages', 'reused');
        continue;
      }

      const msgAt = new Date(daysAgo(i + 1, 10, 0).getTime() + m.offsetHours * 60 * 60 * 1000);
      await db.insert(communicationMessages).values({
        workspaceId: workspace.id,
        conversationId: conv.id,
        direction: m.direction,
        channelType: t.channel,
        senderUserId: m.senderUserId,
        subject: t.subject,
        body: m.body,
        deliveryStatus: m.deliveryStatus,
        providerMessageId,
        senderMetadata: {
          demoSeed: true,
          simulated: true,
          from: m.direction === 'INBOUND' ? participantIdentifier : wsSpec.email,
          to: m.direction === 'INBOUND' ? wsSpec.email : participantIdentifier,
        },
        sentAt: m.direction === 'OUTBOUND' ? msgAt : null,
        receivedAt: m.direction === 'INBOUND' ? msgAt : null,
        createdAt: msgAt,
      });
      stats.record(wsSpec.slug, wsSpec.name, 'messages', 'created');
    }
  }
}
