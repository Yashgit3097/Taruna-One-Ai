import { generateRandomToken } from '../../../common/auth/crypto.js';
import { hasPermission, PERMISSIONS } from '../../../common/auth/permissions.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../../common/errors/AppError.js';
import { aiPendingActionRepository } from '../repositories/aiPendingActionRepository.js';
import { getActionTool } from '../tools/toolRegistry.js';

const ACTION_TTL_MS = 15 * 60 * 1000; // 15 minutes

export const aiActionConfirmationService = {
  async prepareAction({ toolName, rawArgs, ctx }) {
    const tool = getActionTool(toolName);
    if (!tool) {
      throw new BadRequestError(`Unsupported action tool: ${toolName}`, undefined, 'UNKNOWN_TOOL');
    }

    if (!hasPermission(ctx.role, PERMISSIONS.AI_ACTIONS_EXECUTE)) {
      throw new ForbiddenError('You do not have permission to execute AI actions');
    }

    const parsedArgs = tool.schema.parse(rawArgs || {});
    const { actionPayload, previewData } = await tool.buildPreview(parsedArgs, ctx);

    // Supersede any stale pending quotation draft in the same conversation
    if (tool.name === 'create_quotation' && ctx.conversationId) {
      await aiPendingActionRepository.cancelPendingByType({
        conversationId: ctx.conversationId,
        userId: ctx.user.id,
        actionType: 'create_quotation',
      });
    }

    const pending = await aiPendingActionRepository.create({
      workspaceId: ctx.workspace.id,
      userId: ctx.user.id,
      conversationId: ctx.conversationId,
      actionType: tool.name,
      actionPayload,
      previewData,
      status: 'PENDING',
      idempotencyKey: generateRandomToken(24),
      expiresAt: new Date(Date.now() + ACTION_TTL_MS),
    });

    return pending;
  },

  async confirmAction({ actionId, workspaceId, user, role }) {
    if (!hasPermission(role, PERMISSIONS.AI_ACTIONS_EXECUTE)) {
      throw new ForbiddenError('You do not have permission to execute AI actions');
    }

    const existing = await aiPendingActionRepository.findOwned({
      actionId,
      workspaceId,
      userId: user.id,
    });
    if (!existing) {
      throw new NotFoundError('Pending action not found');
    }

    if (existing.status === 'EXECUTED') {
      throw new ConflictError('This action has already been executed', 'ACTION_ALREADY_EXECUTED');
    }
    if (existing.status === 'CANCELLED') {
      throw new BadRequestError('This action was cancelled', undefined, 'ACTION_CANCELLED');
    }
    if (existing.status !== 'PENDING') {
      throw new BadRequestError('This action cannot be executed', undefined, 'ACTION_INVALID_STATE');
    }
    if (new Date(existing.expiresAt).getTime() <= Date.now()) {
      await aiPendingActionRepository.markExpired(existing.id);
      throw new BadRequestError('This confirmation request has expired', undefined, 'ACTION_EXPIRED');
    }

    const tool = getActionTool(existing.actionType);
    if (!tool) {
      throw new BadRequestError('Unsupported action type');
    }

    // Re-check RBAC permission at execution time
    if (!hasPermission(role, tool.permission)) {
      throw new ForbiddenError('You no longer have permission to execute this action');
    }

    const claimed = await aiPendingActionRepository.claimForExecution({
      actionId: existing.id,
      workspaceId,
      userId: user.id,
    });
    if (!claimed) {
      throw new ConflictError('Action is already being processed', 'ACTION_CONFLICT');
    }

    try {
      const parsedPayload = tool.schema.parse(claimed.actionPayload);
      const resultData = await tool.execute(parsedPayload, {
        workspace: { id: workspaceId },
        user,
        role,
      });
      return await aiPendingActionRepository.markExecuted({
        actionId: claimed.id,
        resultData,
      });
    } catch (err) {
      await aiPendingActionRepository.markFailed({
        actionId: claimed.id,
        errorMessage: err.message,
      });
      throw err;
    }
  },

  async cancelAction({ actionId, workspaceId, user }) {
    const existing = await aiPendingActionRepository.findOwned({
      actionId,
      workspaceId,
      userId: user.id,
    });
    if (!existing) {
      throw new NotFoundError('Pending action not found');
    }
    if (existing.status !== 'PENDING') {
      throw new BadRequestError('Only pending actions can be cancelled');
    }
    return aiPendingActionRepository.markCancelled({
      actionId: existing.id,
      workspaceId,
      userId: user.id,
    });
  },
};
