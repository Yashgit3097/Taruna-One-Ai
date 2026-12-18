import { AppError, ForbiddenError } from '../../../common/errors/AppError.js';
import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendSuccess } from '../../../common/utils/response.js';
import { channelService, getDecryptedChannelSecrets } from '../services/channelService.js';
import { communicationTemplateService } from '../services/communicationTemplateService.js';
import { conversationAiService } from '../services/conversationAiService.js';
import { conversationService } from '../services/conversationService.js';
import { verifyMetaSignature, whatsappCloudAdapter } from '../services/whatsappCloudAdapter.js';

export const communicationController = {
  // Conversations
  listConversations: asyncHandler(async (req, res) => {
    const data = await conversationService.listConversations({
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
      filter: req.query.filter,
      channelType: req.query.channelType,
      assignedTo: req.query.assignedTo,
      search: req.query.search,
      page: req.query.page,
      limit: req.query.limit,
    });
    return sendSuccess(res, { ...data, syncedAt: new Date().toISOString() });
  }),

  getConversation: asyncHandler(async (req, res) => {
    const data = await conversationService.getConversationDetail({
      workspaceId: req.workspace.id,
      conversationId: req.params.conversationId,
      markRead: req.query.markRead !== 'false',
    });
    return sendSuccess(res, data);
  }),

  updateConversation: asyncHandler(async (req, res) => {
    const conv = await conversationService.updateConversation({
      workspaceId: req.workspace.id,
      conversationId: req.params.conversationId,
      payload: req.body,
    });
    return sendSuccess(res, { conversation: conv }, 'Conversation updated');
  }),

  assignConversation: asyncHandler(async (req, res) => {
    const conv = await conversationService.assignConversation({
      workspaceId: req.workspace.id,
      conversationId: req.params.conversationId,
      assignedUserId: req.body.assignedUserId,
    });
    return sendSuccess(res, { conversation: conv }, 'Conversation assigned');
  }),

  sendMessage: asyncHandler(async (req, res) => {
    const data = await conversationService.startOrSendMessage({
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
      conversationId: req.params.conversationId || null,
      ...req.body,
    });
    return sendSuccess(res, data, 'Message processed', 201);
  }),

  addInternalNote: asyncHandler(async (req, res) => {
    const note = await conversationService.addInternalNote({
      workspaceId: req.workspace.id,
      conversationId: req.params.conversationId,
      actorUser: req.auth.user,
      body: req.body.body,
    });
    return sendSuccess(res, { message: note }, 'Internal note added', 201);
  }),

  // AI Conversation Intelligence
  summarizeConversation: asyncHandler(async (req, res) => {
    const result = await conversationAiService.summarizeConversation({
      workspaceId: req.workspace.id,
      conversationId: req.params.conversationId,
    });
    return sendSuccess(res, result);
  }),

  extractRequirements: asyncHandler(async (req, res) => {
    const result = await conversationAiService.extractRequirements({
      workspaceId: req.workspace.id,
      conversationId: req.params.conversationId,
    });
    return sendSuccess(res, result);
  }),

  draftReply: asyncHandler(async (req, res) => {
    const result = await conversationAiService.draftReply({
      workspace: req.workspace,
      workspaceId: req.workspace.id,
      conversationId: req.params.conversationId,
      actorUser: req.auth.user,
      goal: req.body.goal,
      tone: req.body.tone,
    });
    return sendSuccess(res, result);
  }),

  // Channels
  listChannels: asyncHandler(async (req, res) => {
    const channels = await channelService.listChannels(req.workspace.id);
    return sendSuccess(res, { channels });
  }),

  createChannel: asyncHandler(async (req, res) => {
    const channel = await channelService.createChannel({
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
      payload: req.body,
    });
    return sendSuccess(res, { channel }, 'Channel created', 201);
  }),

  updateChannel: asyncHandler(async (req, res) => {
    const channel = await channelService.updateChannel({
      workspaceId: req.workspace.id,
      channelId: req.params.channelId,
      actorUser: req.auth.user,
      payload: req.body,
    });
    return sendSuccess(res, { channel }, 'Channel updated');
  }),

  deleteChannel: asyncHandler(async (req, res) => {
    await channelService.deleteChannel({
      workspaceId: req.workspace.id,
      channelId: req.params.channelId,
    });
    return sendSuccess(res, null, 'Channel deleted');
  }),

  testChannel: asyncHandler(async (req, res) => {
    const channel = await channelService.testConnection({
      workspaceId: req.workspace.id,
      channelId: req.params.channelId,
    });
    return sendSuccess(res, { channel });
  }),

  listWhatsAppTemplates: asyncHandler(async (req, res) => {
    const channel = await channelService.getChannelRaw(req.workspace.id, req.params.channelId);
    const data = await whatsappCloudAdapter.listTemplates({ channel });
    return sendSuccess(res, data);
  }),

  // Communication Templates
  listTemplates: asyncHandler(async (req, res) => {
    const templates = await communicationTemplateService.list(
      req.workspace.id,
      req.query.channelType
    );
    return sendSuccess(res, { templates });
  }),

  createTemplate: asyncHandler(async (req, res) => {
    const template = await communicationTemplateService.create({
      workspaceId: req.workspace.id,
      actorUser: req.auth.user,
      payload: req.body,
    });
    return sendSuccess(res, { template }, 'Template created', 201);
  }),

  updateTemplate: asyncHandler(async (req, res) => {
    const template = await communicationTemplateService.update({
      workspaceId: req.workspace.id,
      templateId: req.params.templateId,
      actorUser: req.auth.user,
      payload: req.body,
    });
    return sendSuccess(res, { template }, 'Template updated');
  }),

  deleteTemplate: asyncHandler(async (req, res) => {
    await communicationTemplateService.remove({
      workspaceId: req.workspace.id,
      templateId: req.params.templateId,
    });
    return sendSuccess(res, null, 'Template deleted');
  }),

  // Public Webhooks
  verifyWhatsAppWebhook: asyncHandler(async (req, res) => {
    const channel = await channelService.getChannelByIdGlobal(req.params.channelId);
    if (!channel || channel.channelType !== 'WHATSAPP') {
      throw new ForbiddenError('Invalid webhook channel');
    }
    const verifyToken = channel.connectionConfig?.verifyToken;
    if (
      req.query['hub.mode'] === 'subscribe' &&
      verifyToken &&
      req.query['hub.verify_token'] === verifyToken
    ) {
      return res.status(200).send(req.query['hub.challenge'] || '');
    }
    throw new ForbiddenError('Webhook verification failed');
  }),

  handleWhatsAppWebhook: asyncHandler(async (req, res) => {
    const channel = await channelService.getChannelByIdGlobal(req.params.channelId);
    if (!channel || channel.channelType !== 'WHATSAPP') {
      throw new ForbiddenError('Invalid webhook channel');
    }
    const secrets = getDecryptedChannelSecrets(channel);
    const sig = req.headers['x-hub-signature-256'];
    const rawBody = JSON.stringify(req.body || {});
    if (!verifyMetaSignature(rawBody, sig, secrets.appSecret)) {
      throw new AppError('Invalid WhatsApp webhook signature', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const entries = req.body?.entry || [];
    for (const entry of entries) {
      for (const change of entry.changes || []) {
        const val = change.value || {};
        for (const m of val.messages || []) {
          await conversationService.ingestInboundMessage({
            workspaceId: channel.workspaceId,
            channelId: channel.id,
            channelType: 'WHATSAPP',
            participantIdentifier: m.from,
            participantName: val.contacts?.[0]?.profile?.name || m.from,
            body: m.text?.body || `[${m.type || 'message'}]`,
            providerMessageId: m.id,
          });
        }
        for (const st of val.statuses || []) {
          await conversationService.updateDeliveryStatus({
            workspaceId: channel.workspaceId,
            providerMessageId: st.id,
            deliveryStatus: st.status,
          });
        }
      }
    }
    return res.status(200).json({ received: true });
  }),

  handleInboundEmailWebhook: asyncHandler(async (req, res) => {
    const channel = await channelService.getChannelByIdGlobal(req.params.channelId);
    if (!channel || channel.channelType !== 'EMAIL') {
      throw new ForbiddenError('Invalid email webhook channel');
    }
    const secrets = getDecryptedChannelSecrets(channel);
    const token = req.headers['x-webhook-secret'];
    if (!secrets.webhookSecret || token !== secrets.webhookSecret) {
      throw new AppError('Invalid email webhook secret', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const result = await conversationService.ingestInboundMessage({
      workspaceId: channel.workspaceId,
      channelId: channel.id,
      channelType: 'EMAIL',
      participantIdentifier: req.body.fromEmail,
      participantName: req.body.fromName || null,
      subject: req.body.subject || null,
      body: req.body.text || req.body.body || '',
      providerMessageId: req.body.messageId || null,
      inReplyTo: req.body.inReplyTo || null,
      externalThreadId: req.body.threadId || null,
      attachments: req.body.attachments || [],
    });

    return sendSuccess(res, result);
  }),
};
