import { and, desc, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import { db } from '../../../database/db.js';
import {
  communicationChannels,
  communicationMessages,
  contacts,
  conversations,
  crmActivities,
  leads,
  notifications,
  quotations,
  tasks,
  users,
  workspaceMembers,
} from '../../../database/schema/index.js';
import { BadRequestError, NotFoundError } from '../../../common/errors/AppError.js';
import { followUpIntelligenceService } from '../../automation/services/followUpIntelligenceService.js';
import { channelService } from './channelService.js';
import { emailChannelAdapter, sanitizeEmailText } from './emailChannelAdapter.js';
import { whatsappCloudAdapter } from './whatsappCloudAdapter.js';

const ALLOWED_ATTACHMENT_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'text/plain',
  'text/csv',
]);

function validateAttachments(attachments = []) {
  return (attachments || []).map((att) => {
    if (!ALLOWED_ATTACHMENT_MIMES.has(att.mimeType)) {
      throw new BadRequestError(`Unsupported attachment type: ${att.mimeType}`);
    }
    if (Number(att.fileSize || 0) > 10 * 1024 * 1024) {
      throw new BadRequestError(`Attachment "${att.fileName}" exceeds 10MB limit`);
    }
    return {
      fileName: String(att.fileName).slice(0, 160),
      mimeType: att.mimeType,
      fileSize: Number(att.fileSize || 0),
    };
  });
}

async function resolveContactByParticipant(workspaceId, channelType, identifier) {
  if (!identifier) return null;
  const clean = String(identifier).trim();
  if (channelType === 'EMAIL') {
    const [row] = await db
      .select()
      .from(contacts)
      .where(
        and(
          eq(contacts.workspaceId, workspaceId),
          isNull(contacts.deletedAt),
          ilike(contacts.email, clean)
        )
      )
      .limit(1);
    return row || null;
  }
  const digits = clean.replace(/\D/g, '').slice(-10);
  if (!digits) return null;
  const rows = await db
    .select()
    .from(contacts)
    .where(and(eq(contacts.workspaceId, workspaceId), isNull(contacts.deletedAt)))
    .limit(200);
  return (
    rows.find(
      (c) =>
        (c.phone && c.phone.replace(/\D/g, '').endsWith(digits)) ||
        (c.alternatePhone && c.alternatePhone.replace(/\D/g, '').endsWith(digits))
    ) || null
  );
}

export const conversationService = {
  async listConversations({
    workspaceId,
    actorUser,
    filter = 'all',
    channelType = '',
    assignedTo = '',
    search = '',
    page = 1,
    limit = 25,
  }) {
    const conds = [eq(conversations.workspaceId, workspaceId)];

    if (filter === 'archived') {
      conds.push(eq(conversations.status, 'ARCHIVED'));
    } else {
      conds.push(sql`${conversations.status} != 'ARCHIVED'`);
      if (filter === 'unread') conds.push(sql`${conversations.unreadCount} > 0`);
      if (filter === 'assigned_to_me') conds.push(eq(conversations.assignedUserId, actorUser.id));
      if (filter === 'unassigned') conds.push(isNull(conversations.assignedUserId));
    }

    if (channelType) conds.push(eq(conversations.channelType, channelType));
    if (assignedTo) conds.push(eq(conversations.assignedUserId, assignedTo));

    if (search) {
      const pattern = `%${String(search).trim()}%`;
      conds.push(
        or(
          ilike(conversations.participantName, pattern),
          ilike(conversations.participantIdentifier, pattern),
          ilike(conversations.subject, pattern),
          ilike(conversations.lastMessagePreview, pattern)
        )
      );
    }

    const p = Math.max(1, Number(page) || 1);
    const l = Math.min(100, Math.max(1, Number(limit) || 25));

    const rows = await db
      .select({
        conversation: conversations,
        assigneeName: users.name,
        contactFirst: contacts.firstName,
        contactLast: contacts.lastName,
        contactCompany: contacts.companyName,
      })
      .from(conversations)
      .leftJoin(users, eq(conversations.assignedUserId, users.id))
      .leftJoin(contacts, eq(conversations.contactId, contacts.id))
      .where(and(...conds))
      .orderBy(desc(conversations.lastMessageAt))
      .limit(l)
      .offset((p - 1) * l);

    return {
      items: rows.map((r) => ({
        ...r.conversation,
        assigneeName: r.assigneeName || null,
        contactName: r.contactFirst
          ? `${r.contactFirst} ${r.contactLast || ''}`.trim()
          : r.conversation.participantName,
        companyName: r.contactCompany || null,
      })),
      pagination: { page: p, limit: l },
    };
  },

  async getConversationDetail({ workspaceId, conversationId, markRead = true }) {
    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, conversationId), eq(conversations.workspaceId, workspaceId)))
      .limit(1);
    if (!conv) throw new NotFoundError('Conversation not found');

    if (markRead && conv.unreadCount > 0) {
      await db
        .update(conversations)
        .set({ unreadCount: 0, updatedAt: new Date() })
        .where(eq(conversations.id, conv.id));
      conv.unreadCount = 0;
    }

    const messages = await db
      .select({
        message: communicationMessages,
        senderName: users.name,
      })
      .from(communicationMessages)
      .leftJoin(users, eq(communicationMessages.senderUserId, users.id))
      .where(
        and(
          eq(communicationMessages.workspaceId, workspaceId),
          eq(communicationMessages.conversationId, conv.id)
        )
      )
      .orderBy(communicationMessages.createdAt);

    let contactContext = null;
    if (conv.contactId) {
      const [contact] = await db
        .select()
        .from(contacts)
        .where(and(eq(contacts.id, conv.contactId), eq(contacts.workspaceId, workspaceId)))
        .limit(1);
      if (contact) {
        const [contactLeads, contactQuotes, contactTasks, health] = await Promise.all([
          db
            .select()
            .from(leads)
            .where(and(eq(leads.workspaceId, workspaceId), eq(leads.contactId, contact.id), isNull(leads.deletedAt)))
            .limit(10),
          db
            .select()
            .from(quotations)
            .where(and(eq(quotations.workspaceId, workspaceId), eq(quotations.contactId, contact.id), isNull(quotations.deletedAt)))
            .orderBy(desc(quotations.createdAt))
            .limit(10),
          db
            .select()
            .from(tasks)
            .where(and(eq(tasks.workspaceId, workspaceId), eq(tasks.relatedContactId, contact.id), isNull(tasks.deletedAt)))
            .orderBy(desc(tasks.createdAt))
            .limit(10),
          followUpIntelligenceService.getContactHealth({ workspaceId, contact }),
        ]);
        contactContext = {
          contact,
          leads: contactLeads,
          quotations: contactQuotes,
          tasks: contactTasks,
          health,
        };
      }
    }

    return {
      conversation: conv,
      messages: messages.map((m) => ({
        ...m.message,
        senderName: m.senderName || null,
      })),
      contactContext,
    };
  },

  async startOrSendMessage({
    workspaceId,
    actorUser,
    conversationId = null,
    channelType = 'EMAIL',
    channelId = null,
    to,
    cc = [],
    bcc = [],
    subject = '',
    body,
    contactId = null,
    leadId = null,
    templateName = null,
    templateVariables = [],
    attachments = [],
    transportOverride = null,
    fetchOverride = null,
  }) {
    const cleanBody = String(body || '').trim();
    if (!cleanBody && !templateName) {
      throw new BadRequestError('Message body is required');
    }
    const safeAttachments = validateAttachments(attachments);
    const now = new Date();

    let conv = null;
    if (conversationId) {
      const [found] = await db
        .select()
        .from(conversations)
        .where(and(eq(conversations.id, conversationId), eq(conversations.workspaceId, workspaceId)))
        .limit(1);
      if (!found) throw new NotFoundError('Conversation not found');
      conv = found;
    }

    const resolvedChannelType = conv?.channelType || channelType;
    const recipient = conv?.participantIdentifier || String(to || '').trim();
    if (!recipient) {
      throw new BadRequestError('Recipient email or phone is required');
    }

    let channel = null;
    if (channelId) {
      channel = await channelService.getChannelRaw(workspaceId, channelId).catch(() => null);
    } else {
      if (conv?.channelId) {
        const convChan = await channelService
          .getChannelRaw(workspaceId, conv.channelId)
          .catch(() => null);
        if (convChan && convChan.connectionStatus === 'CONNECTED') {
          channel = convChan;
        }
      }
      if (!channel) {
        const wsChannels = await db
          .select()
          .from(communicationChannels)
          .where(
            and(
              eq(communicationChannels.workspaceId, workspaceId),
              eq(communicationChannels.channelType, resolvedChannelType)
            )
          )
          .orderBy(desc(communicationChannels.updatedAt));
        channel =
          wsChannels.find((c) => c.connectionStatus === 'CONNECTED') ||
          wsChannels[0] ||
          null;
      }
    }

    let sendRes;
    if (resolvedChannelType === 'WHATSAPP') {
      sendRes = await whatsappCloudAdapter.sendMessage({
        channel,
        toPhone: recipient,
        body: cleanBody,
        templateName,
        templateVariables,
        fetchOverride,
      });
    } else {
      sendRes = await emailChannelAdapter.sendEmail({
        channel,
        to: recipient,
        cc,
        bcc,
        subject: subject || conv?.subject || 'Message from TARUNA ONE AI',
        body: cleanBody,
        inReplyTo: conv?.externalThreadId || null,
        transportOverride,
      });
    }

    const matchedContact =
      conv?.contactId
        ? { id: conv.contactId }
        : contactId
          ? { id: contactId }
          : await resolveContactByParticipant(workspaceId, resolvedChannelType, recipient);

    return db.transaction(async (tx) => {
      if (!conv) {
        const [createdConv] = await tx
          .insert(conversations)
          .values({
            workspaceId,
            channelId: channel?.id || null,
            channelType: resolvedChannelType,
            contactId: matchedContact?.id || null,
            leadId: leadId || null,
            assignedUserId: actorUser.id,
            subject: subject || null,
            participantIdentifier: recipient,
            status: 'OPEN',
            unreadCount: 0,
            lastMessagePreview: cleanBody.slice(0, 280),
            lastMessageAt: now,
          })
          .returning();
        conv = createdConv;
      } else {
        await tx
          .update(conversations)
          .set({
            lastMessagePreview: cleanBody.slice(0, 280),
            lastMessageAt: now,
            updatedAt: now,
          })
          .where(eq(conversations.id, conv.id));
      }

      const [msg] = await tx
        .insert(communicationMessages)
        .values({
          workspaceId,
          conversationId: conv.id,
          direction: 'OUTBOUND',
          channelType: resolvedChannelType,
          subject: subject || conv.subject || null,
          body: cleanBody,
          providerMessageId: sendRes.providerMessageId || null,
          deliveryStatus: sendRes.deliveryStatus,
          deliveryError: sendRes.error || null,
          senderUserId: actorUser.id,
          attachments: safeAttachments,
          sentAt: sendRes.deliveryStatus === 'SUBMITTED' ? now : null,
        })
        .returning();

      if (sendRes.deliveryStatus === 'SUBMITTED' && (conv.contactId || conv.leadId)) {
        const targetEntityType = conv.leadId ? 'LEAD' : 'CONTACT';
        const targetEntityId = conv.leadId || conv.contactId;
        await tx.insert(crmActivities).values({
          workspaceId,
          entityType: targetEntityType,
          entityId: targetEntityId,
          actionType: resolvedChannelType === 'WHATSAPP' ? 'WHATSAPP_SENT' : 'EMAIL',
          actorUserId: actorUser.id,
          summary: `Sent ${resolvedChannelType.toLowerCase()} message to ${recipient}`,
          metadata: { conversationId: conv.id, messageId: msg.id },
        });
      }

      return { conversation: conv, message: msg, delivery: sendRes };
    });
  },

  async addInternalNote({ workspaceId, conversationId, actorUser, body }) {
    const clean = String(body || '').trim();
    if (!clean) throw new BadRequestError('Note body is required');

    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, conversationId), eq(conversations.workspaceId, workspaceId)))
      .limit(1);
    if (!conv) throw new NotFoundError('Conversation not found');

    const [msg] = await db
      .insert(communicationMessages)
      .values({
        workspaceId,
        conversationId: conv.id,
        direction: 'INTERNAL_NOTE',
        channelType: 'INTERNAL',
        body: clean,
        deliveryStatus: 'RECEIVED',
        senderUserId: actorUser.id,
      })
      .returning();

    return msg;
  },

  async ingestInboundMessage({
    workspaceId,
    channelId = null,
    channelType,
    participantIdentifier,
    participantName = null,
    subject = null,
    body,
    providerMessageId,
    inReplyTo = null,
    externalThreadId = null,
    attachments = [],
    receivedAt = new Date(),
  }) {
    const cleanId = String(participantIdentifier || '').trim();
    const cleanBody = sanitizeEmailText(body);
    if (!cleanId || !cleanBody) {
      throw new BadRequestError('Inbound message requires sender identifier and body');
    }

    if (providerMessageId) {
      const [dup] = await db
        .select({ id: communicationMessages.id })
        .from(communicationMessages)
        .where(
          and(
            eq(communicationMessages.workspaceId, workspaceId),
            eq(communicationMessages.providerMessageId, providerMessageId)
          )
        )
        .limit(1);
      if (dup) {
        return { duplicate: true, messageId: dup.id };
      }
    }

    const matchedContact = await resolveContactByParticipant(workspaceId, channelType, cleanId);

    return db.transaction(async (tx) => {
      let conv = null;
      if (inReplyTo || externalThreadId) {
        const [byThread] = await tx
          .select()
          .from(conversations)
          .where(
            and(
              eq(conversations.workspaceId, workspaceId),
              eq(conversations.channelType, channelType),
              eq(conversations.externalThreadId, inReplyTo || externalThreadId)
            )
          )
          .limit(1);
        conv = byThread || null;
      }

      if (!conv) {
        const [byParticipant] = await tx
          .select()
          .from(conversations)
          .where(
            and(
              eq(conversations.workspaceId, workspaceId),
              eq(conversations.channelType, channelType),
              eq(conversations.participantIdentifier, cleanId),
              sql`${conversations.status} != 'ARCHIVED'`
            )
          )
          .orderBy(desc(conversations.lastMessageAt))
          .limit(1);
        conv = byParticipant || null;
      }

      if (!conv) {
        const [created] = await tx
          .insert(conversations)
          .values({
            workspaceId,
            channelId,
            channelType,
            contactId: matchedContact?.id || null,
            subject: subject || null,
            externalThreadId: externalThreadId || providerMessageId || null,
            participantIdentifier: cleanId,
            participantName: participantName || matchedContact?.firstName || cleanId,
            status: 'OPEN',
            unreadCount: 1,
            lastMessagePreview: cleanBody.slice(0, 280),
            lastMessageAt: receivedAt,
          })
          .returning();
        conv = created;
      } else {
        await tx
          .update(conversations)
          .set({
            status: conv.status === 'CLOSED' ? 'OPEN' : conv.status,
            unreadCount: (conv.unreadCount || 0) + 1,
            lastMessagePreview: cleanBody.slice(0, 280),
            lastMessageAt: receivedAt,
            updatedAt: new Date(),
          })
          .where(eq(conversations.id, conv.id));
      }

      const [msg] = await tx
        .insert(communicationMessages)
        .values({
          workspaceId,
          conversationId: conv.id,
          direction: 'INBOUND',
          channelType,
          subject: subject || null,
          body: cleanBody,
          providerMessageId: providerMessageId || null,
          inReplyTo: inReplyTo || null,
          deliveryStatus: 'RECEIVED',
          attachments,
          receivedAt,
        })
        .returning();

      if (conv.contactId) {
        await tx.insert(crmActivities).values({
          workspaceId,
          entityType: 'CONTACT',
          entityId: conv.contactId,
          actionType: channelType === 'WHATSAPP' ? 'WHATSAPP_RECEIVED' : 'EMAIL',
          actorUserId: conv.assignedUserId || matchedContact.createdBy,
          summary: `Received ${channelType.toLowerCase()} message from ${cleanId}`,
          metadata: { conversationId: conv.id, messageId: msg.id },
        });
      }

      if (conv.assignedUserId) {
        await tx
          .insert(notifications)
          .values({
            workspaceId,
            recipientUserId: conv.assignedUserId,
            type: 'INBOUND_MESSAGE',
            title: `New ${channelType} message from ${conv.participantName || cleanId}`,
            message: cleanBody.slice(0, 180),
            entityType: 'CONVERSATION',
            entityId: conv.id,
            dedupeKey: `inbound:${msg.id}`,
          })
          .onConflictDoNothing();
      }

      return { duplicate: false, conversation: conv, message: msg };
    });
  },

  async updateDeliveryStatus({ workspaceId, providerMessageId, deliveryStatus }) {
    if (!providerMessageId) return;
    await db
      .update(communicationMessages)
      .set({ deliveryStatus: String(deliveryStatus).toUpperCase() })
      .where(
        and(
          eq(communicationMessages.workspaceId, workspaceId),
          eq(communicationMessages.providerMessageId, providerMessageId)
        )
      );
  },

  async assignConversation({ workspaceId, conversationId, assignedUserId }) {
    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, conversationId), eq(conversations.workspaceId, workspaceId)))
      .limit(1);
    if (!conv) throw new NotFoundError('Conversation not found');

    if (assignedUserId) {
      const [member] = await db
        .select({ userId: workspaceMembers.userId })
        .from(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.workspaceId, workspaceId),
            eq(workspaceMembers.userId, assignedUserId),
            eq(workspaceMembers.status, 'ACTIVE')
          )
        )
        .limit(1);
      if (!member) throw new BadRequestError('Assigned user is not an active workspace member');
    }

    const [updated] = await db
      .update(conversations)
      .set({ assignedUserId: assignedUserId || null, updatedAt: new Date() })
      .where(eq(conversations.id, conversationId))
      .returning();
    return updated;
  },

  async updateConversation({ workspaceId, conversationId, payload }) {
    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, conversationId), eq(conversations.workspaceId, workspaceId)))
      .limit(1);
    if (!conv) throw new NotFoundError('Conversation not found');

    const patch = { updatedAt: new Date() };
    if (payload.status !== undefined) patch.status = payload.status;
    if (payload.unreadCount !== undefined) patch.unreadCount = payload.unreadCount;
    if (payload.contactId !== undefined) patch.contactId = payload.contactId;
    if (payload.leadId !== undefined) patch.leadId = payload.leadId;

    const [updated] = await db
      .update(conversations)
      .set(patch)
      .where(eq(conversations.id, conversationId))
      .returning();
    return updated;
  },
};
