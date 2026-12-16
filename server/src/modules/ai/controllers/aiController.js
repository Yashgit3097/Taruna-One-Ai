import { NotFoundError } from '../../../common/errors/AppError.js';
import { asyncHandler } from '../../../common/utils/asyncHandler.js';
import { sendCreated, sendSuccess } from '../../../common/utils/response.js';
import { aiConversationRepository } from '../repositories/aiConversationRepository.js';
import { aiActionConfirmationService } from '../services/aiActionConfirmationService.js';
import { aiConversationService } from '../services/aiConversationService.js';
import { aiOrchestrationService } from '../services/aiOrchestrationService.js';

export const aiController = {
  createConversation: asyncHandler(async (req, res) => {
    const conversation = await aiConversationService.createConversation({
      workspaceId: req.workspace.id,
      userId: req.auth.user.id,
      title: req.body?.title,
    });
    return sendCreated(res, { conversation });
  }),

  listConversations: asyncHandler(async (req, res) => {
    const conversations = await aiConversationService.listConversations({
      workspaceId: req.workspace.id,
      userId: req.auth.user.id,
    });
    return sendSuccess(res, { conversations });
  }),

  getConversation: asyncHandler(async (req, res) => {
    const data = await aiConversationService.getConversation({
      conversationId: req.params.conversationId,
      workspaceId: req.workspace.id,
      userId: req.auth.user.id,
    });
    return sendSuccess(res, data);
  }),

  renameConversation: asyncHandler(async (req, res) => {
    const conversation = await aiConversationService.renameConversation({
      conversationId: req.params.conversationId,
      workspaceId: req.workspace.id,
      userId: req.auth.user.id,
      title: req.body.title,
    });
    return sendSuccess(res, { conversation });
  }),

  deleteConversation: asyncHandler(async (req, res) => {
    await aiConversationService.deleteConversation({
      conversationId: req.params.conversationId,
      workspaceId: req.workspace.id,
      userId: req.auth.user.id,
    });
    return sendSuccess(res, null, 'Conversation deleted');
  }),

  sendMessage: asyncHandler(async (req, res) => {
    const conversation = await aiConversationRepository.findOwned({
      conversationId: req.params.conversationId,
      workspaceId: req.workspace.id,
      userId: req.auth.user.id,
    });
    if (!conversation) {
      throw new NotFoundError('Conversation not found');
    }

    if (req.body.stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const abortController = new AbortController();
      req.on('close', () => abortController.abort());

      const writeEvent = (event, data) => {
        if (res.writableEnded) return;
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      try {
        const result = await aiOrchestrationService.processUserMessage({
          conversation,
          workspace: req.workspace,
          user: req.auth.user,
          role: req.membership.role,
          content: req.body.content,
          signal: abortController.signal,
          onToken: (text) => writeEvent('token', { text }),
        });

        writeEvent('done', result);
        res.end();
      } catch (err) {
        writeEvent('error', {
          code: err.code || 'AI_ERROR',
          message: err.message || 'AI request failed',
        });
        res.end();
      }
      return;
    }

    const result = await aiOrchestrationService.processUserMessage({
      conversation,
      workspace: req.workspace,
      user: req.auth.user,
      role: req.membership.role,
      content: req.body.content,
    });
    return sendCreated(res, result);
  }),

  confirmAction: asyncHandler(async (req, res) => {
    const action = await aiActionConfirmationService.confirmAction({
      actionId: req.params.actionId,
      workspaceId: req.workspace.id,
      user: req.auth.user,
      role: req.membership.role,
    });
    return sendSuccess(res, { action }, 'Action executed successfully');
  }),

  cancelAction: asyncHandler(async (req, res) => {
    const action = await aiActionConfirmationService.cancelAction({
      actionId: req.params.actionId,
      workspaceId: req.workspace.id,
      user: req.auth.user,
    });
    return sendSuccess(res, { action }, 'Action cancelled');
  }),

  getUsage: asyncHandler(async (req, res) => {
    const summary = await aiConversationService.getUsageSummary({
      workspaceId: req.workspace.id,
    });
    return sendSuccess(res, { usage: summary });
  }),
};
