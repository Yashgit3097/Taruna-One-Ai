import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { PERMISSIONS } from '../../../common/auth/permissions.js';
import { authenticate } from '../../../common/middleware/authenticate.js';
import { validate } from '../../../common/middleware/validate.js';
import { requireWorkspaceContext } from '../../workspaces/middleware/requireWorkspaceContext.js';
import { communicationController } from '../controllers/communicationController.js';
import {
  assignConversationSchema,
  createChannelSchema,
  createTemplateSchema,
  draftReplySchema,
  internalNoteSchema,
  sendMessageSchema,
  updateChannelSchema,
  updateConversationSchema,
  updateTemplateSchema,
  uuidParam,
} from '../validators/communicationValidators.js';

export const communicationRoutes = Router();
communicationRoutes.use(authenticate);

// Conversations
communicationRoutes.get(
  '/conversations',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_READ),
  communicationController.listConversations
);

communicationRoutes.post(
  '/conversations',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_SEND),
  validate({ body: sendMessageSchema }),
  communicationController.sendMessage
);

communicationRoutes.get(
  '/conversations/:conversationId',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_READ),
  validate({ params: uuidParam('conversationId') }),
  communicationController.getConversation
);

communicationRoutes.patch(
  '/conversations/:conversationId',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_READ),
  validate({ params: uuidParam('conversationId'), body: updateConversationSchema }),
  communicationController.updateConversation
);

communicationRoutes.post(
  '/conversations/:conversationId/assign',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_SEND),
  validate({ params: uuidParam('conversationId'), body: assignConversationSchema }),
  communicationController.assignConversation
);

communicationRoutes.post(
  '/conversations/:conversationId/messages',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_SEND),
  validate({ params: uuidParam('conversationId'), body: sendMessageSchema }),
  communicationController.sendMessage
);

communicationRoutes.post(
  '/conversations/:conversationId/notes',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_READ),
  validate({ params: uuidParam('conversationId'), body: internalNoteSchema }),
  communicationController.addInternalNote
);

// AI Conversation Intelligence
communicationRoutes.post(
  '/conversations/:conversationId/summarize',
  requireWorkspaceContext(PERMISSIONS.AI_USE),
  validate({ params: uuidParam('conversationId') }),
  communicationController.summarizeConversation
);

communicationRoutes.post(
  '/conversations/:conversationId/extract-requirements',
  requireWorkspaceContext(PERMISSIONS.AI_USE),
  validate({ params: uuidParam('conversationId') }),
  communicationController.extractRequirements
);

communicationRoutes.post(
  '/conversations/:conversationId/draft-reply',
  requireWorkspaceContext(PERMISSIONS.AI_USE),
  validate({ params: uuidParam('conversationId'), body: draftReplySchema }),
  communicationController.draftReply
);

// Channels
communicationRoutes.get(
  '/channels',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_READ),
  communicationController.listChannels
);

communicationRoutes.post(
  '/channels',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_MANAGE),
  validate({ body: createChannelSchema }),
  communicationController.createChannel
);

communicationRoutes.patch(
  '/channels/:channelId',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_MANAGE),
  validate({ params: uuidParam('channelId'), body: updateChannelSchema }),
  communicationController.updateChannel
);

communicationRoutes.post(
  '/channels/:channelId/test',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_MANAGE),
  validate({ params: uuidParam('channelId') }),
  communicationController.testChannel
);

communicationRoutes.get(
  '/channels/:channelId/whatsapp-templates',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_READ),
  validate({ params: uuidParam('channelId') }),
  communicationController.listWhatsAppTemplates
);

communicationRoutes.delete(
  '/channels/:channelId',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_MANAGE),
  validate({ params: uuidParam('channelId') }),
  communicationController.deleteChannel
);

// Templates
communicationRoutes.get(
  '/templates',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_READ),
  communicationController.listTemplates
);

communicationRoutes.post(
  '/templates',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_MANAGE),
  validate({ body: createTemplateSchema }),
  communicationController.createTemplate
);

communicationRoutes.patch(
  '/templates/:templateId',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_MANAGE),
  validate({ params: uuidParam('templateId'), body: updateTemplateSchema }),
  communicationController.updateTemplate
);

communicationRoutes.delete(
  '/templates/:templateId',
  requireWorkspaceContext(PERMISSIONS.COMMUNICATIONS_MANAGE),
  validate({ params: uuidParam('templateId') }),
  communicationController.deleteTemplate
);

// Public Webhooks (signature/token authenticated)
const webhookLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});

export const communicationWebhookRoutes = Router();
communicationWebhookRoutes.use(webhookLimiter);

communicationWebhookRoutes.get(
  '/whatsapp/:channelId',
  validate({ params: uuidParam('channelId') }),
  communicationController.verifyWhatsAppWebhook
);

communicationWebhookRoutes.post(
  '/whatsapp/:channelId',
  validate({ params: uuidParam('channelId') }),
  communicationController.handleWhatsAppWebhook
);

communicationWebhookRoutes.post(
  '/email/:channelId',
  validate({ params: uuidParam('channelId') }),
  communicationController.handleInboundEmailWebhook
);
