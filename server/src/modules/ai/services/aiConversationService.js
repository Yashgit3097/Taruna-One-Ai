import { NotFoundError } from '../../../common/errors/AppError.js';
import { aiConversationRepository } from '../repositories/aiConversationRepository.js';
import { aiMessageRepository } from '../repositories/aiMessageRepository.js';
import { aiPendingActionRepository } from '../repositories/aiPendingActionRepository.js';
import { aiUsageRepository } from '../repositories/aiUsageRepository.js';

export const aiConversationService = {
  async createConversation({ workspaceId, userId, title }) {
    return aiConversationRepository.create({
      workspaceId,
      userId,
      title: title?.trim() || 'New Conversation',
    });
  },

  async listConversations({ workspaceId, userId }) {
    return aiConversationRepository.listForUser({ workspaceId, userId });
  },

  async getConversation({ conversationId, workspaceId, userId }) {
    const conversation = await aiConversationRepository.findOwned({
      conversationId,
      workspaceId,
      userId,
    });
    if (!conversation) {
      throw new NotFoundError('Conversation not found');
    }

    const [messages, pendingActions] = await Promise.all([
      aiMessageRepository.listForConversation(conversationId),
      aiPendingActionRepository.listForConversation(conversationId),
    ]);

    return {
      conversation,
      messages,
      pendingActions,
    };
  },

  async renameConversation({ conversationId, workspaceId, userId, title }) {
    const updated = await aiConversationRepository.rename({
      conversationId,
      workspaceId,
      userId,
      title: title.trim(),
    });
    if (!updated) {
      throw new NotFoundError('Conversation not found');
    }
    return updated;
  },

  async deleteConversation({ conversationId, workspaceId, userId }) {
    const deleted = await aiConversationRepository.softDelete({
      conversationId,
      workspaceId,
      userId,
    });
    if (!deleted) {
      throw new NotFoundError('Conversation not found');
    }
  },

  async getUsageSummary({ workspaceId, userId = null }) {
    return aiUsageRepository.summarize({ workspaceId, userId });
  },
};
