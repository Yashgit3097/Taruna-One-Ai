import { crmConfigService } from '../../crmConfig/services/crmConfigService.js';
import { buildSystemPrompt } from '../prompts/systemPrompt.js';
import { defaultGeminiProvider } from '../providers/geminiProvider.js';
import { aiConversationRepository } from '../repositories/aiConversationRepository.js';
import { aiMessageRepository } from '../repositories/aiMessageRepository.js';
import { aiUsageRepository } from '../repositories/aiUsageRepository.js';
import {
  getActionTool,
  getAuthorizedToolDeclarations,
  getReadOnlyTool,
} from '../tools/toolRegistry.js';
import { aiActionConfirmationService } from './aiActionConfirmationService.js';

const MAX_TOOL_ROUNDS = 4;
const MAX_TOOL_RESULT_CHARS = 12_000;

function truncateToolResult(result) {
  const json = JSON.stringify(result);
  if (json.length <= MAX_TOOL_RESULT_CHARS) return result;
  return {
    truncated: true,
    preview: json.slice(0, MAX_TOOL_RESULT_CHARS),
  };
}

function buildInitialTitle(text) {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) return 'New Conversation';
  return clean.length > 60 ? `${clean.slice(0, 57)}...` : clean;
}

function toProviderHistory(dbMessages) {
  return dbMessages
    .filter((m) => m.role === 'USER' || m.role === 'ASSISTANT')
    .map((m) => ({
      role: m.role === 'USER' ? 'user' : 'model',
      parts: [{ text: m.content }],
    }));
}

export function createAIOrchestrationService(provider = defaultGeminiProvider) {
  return {
    async processUserMessage({
      conversation,
      workspace,
      user,
      role,
      content,
      onToken = null,
      signal = undefined,
    }) {
      // 1. Persist user message immediately
      const userMessage = await aiMessageRepository.create({
        conversationId: conversation.id,
        workspaceId: workspace.id,
        userId: user.id,
        role: 'USER',
        content,
      });

      // Auto-title conversation on first message
      if (conversation.title === 'New Conversation') {
        await aiConversationRepository.rename({
          conversationId: conversation.id,
          workspaceId: workspace.id,
          userId: user.id,
          title: buildInitialTitle(content),
        });
      }

      const recentHistory = await aiMessageRepository.listRecentForContext(conversation.id, 14);
      const crmConfig = await crmConfigService.getWorkspaceConfig(workspace.id);
      const contents = toProviderHistory(recentHistory);
      const systemInstruction = buildSystemPrompt({ workspace, user, role, crmConfig });
      const toolDeclarations = getAuthorizedToolDeclarations(role);

      const pendingActions = [];
      let totalInputTokens = 0;
      let totalOutputTokens = 0;
      let totalTokens = 0;
      let hasUsage = false;
      let finalText = '';

      try {
        for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
          const isStreaming = Boolean(onToken) && round > 0;
          const result = isStreaming
            ? await provider.stream({
                systemInstruction,
                contents,
                toolDeclarations,
                onChunk: onToken,
                signal,
              })
            : await provider.generate({
                systemInstruction,
                contents,
                toolDeclarations,
              });

          if (result.usage) {
            hasUsage = true;
            totalInputTokens += result.usage.inputTokens || 0;
            totalOutputTokens += result.usage.outputTokens || 0;
            totalTokens += result.usage.totalTokens || 0;
          }

          const calls = result.functionCalls || [];
          if (calls.length === 0) {
            finalText = result.text || 'I could not generate a response.';
            if (onToken && !isStreaming && finalText) {
              onToken(finalText);
            }
            break;
          }

          if (result.candidateContent) {
            contents.push(result.candidateContent);
          }

          const toolResponseParts = [];
          for (const call of calls) {
            const readTool = getReadOnlyTool(call.name);
            const actionTool = getActionTool(call.name);

            let toolOutput;
            try {
              if (readTool) {
                const parsedArgs = readTool.schema.parse(call.args || {});
                const rawResult = await readTool.execute(parsedArgs, {
                  workspace,
                  user,
                  role,
                  conversationId: conversation.id,
                });
                toolOutput = truncateToolResult(rawResult);
              } else if (actionTool) {
                const pending = await aiActionConfirmationService.prepareAction({
                  toolName: call.name,
                  rawArgs: call.args || {},
                  ctx: {
                    workspace,
                    user,
                    role,
                    conversationId: conversation.id,
                  },
                });
                pendingActions.push(pending);
                toolOutput = {
                  status: 'PENDING_CONFIRMATION',
                  actionId: pending.id,
                  preview: pending.previewData,
                  message: 'Action preview created. Ask the user to confirm before execution.',
                };
              } else {
                toolOutput = { error: `Tool "${call.name}" is not allowed.` };
              }
            } catch (toolErr) {
              toolOutput = { error: toolErr.message || 'Tool execution failed' };
            }

            toolResponseParts.push({
              functionResponse: {
                ...(call.id ? { id: call.id } : {}),
                name: call.name,
                response: { result: toolOutput },
              },
            });
          }

          contents.push({
            role: 'user',
            parts: toolResponseParts,
          });
        }

        if (!finalText) {
          finalText =
            pendingActions.length > 0
              ? 'Please review and confirm the proposed action below.'
              : 'I reached the maximum tool-call limit for this request. Please narrow your question.';
          if (onToken) onToken(finalText);
        }

        const assistantMessage = await aiMessageRepository.create({
          conversationId: conversation.id,
          workspaceId: workspace.id,
          userId: user.id,
          role: 'ASSISTANT',
          content: finalText,
          metadata:
            pendingActions.length > 0
              ? { pendingActionIds: pendingActions.map((a) => a.id) }
              : null,
        });

        await aiConversationRepository.touch(conversation.id);

        await aiUsageRepository.record({
          workspaceId: workspace.id,
          userId: user.id,
          conversationId: conversation.id,
          provider: provider.name || 'gemini',
          model: provider.model,
          inputTokens: hasUsage ? totalInputTokens : null,
          outputTokens: hasUsage ? totalOutputTokens : null,
          totalTokens: hasUsage ? totalTokens : null,
          requestStatus: 'SUCCESS',
        });

        return {
          userMessage,
          assistantMessage,
          pendingActions,
        };
      } catch (err) {
        await aiUsageRepository.record({
          workspaceId: workspace.id,
          userId: user.id,
          conversationId: conversation.id,
          provider: provider.name || 'gemini',
          model: provider.model,
          inputTokens: hasUsage ? totalInputTokens : null,
          outputTokens: hasUsage ? totalOutputTokens : null,
          totalTokens: hasUsage ? totalTokens : null,
          requestStatus: err?.code === 'AI_TIMEOUT' ? 'TIMEOUT' : 'FAILED',
        });
        throw err;
      }
    },
  };
}

export const aiOrchestrationService = createAIOrchestrationService();
