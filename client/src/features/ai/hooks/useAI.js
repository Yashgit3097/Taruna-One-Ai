import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { contactKeys } from '../../contacts/hooks/useContacts.js';
import { leadKeys } from '../../leads/hooks/useLeads.js';
import { quotationKeys } from '../../quotations/hooks/useQuotations.js';
import { taskKeys } from '../../tasks/hooks/useTasks.js';
import { aiService } from '../services/aiService.js';

export const aiKeys = {
  all: (workspaceId, userId) => ['ai', workspaceId, userId],
  conversations: (workspaceId, userId) => ['ai', workspaceId, userId, 'conversations'],
  conversation: (workspaceId, userId, conversationId) => [
    'ai',
    workspaceId,
    userId,
    'conversation',
    conversationId,
  ],
};

export function useAIConversations(workspaceId, userId) {
  return useQuery({
    queryKey: aiKeys.conversations(workspaceId, userId),
    queryFn: () => aiService.listConversations(workspaceId),
    enabled: Boolean(workspaceId) && Boolean(userId),
  });
}

export function useAIConversationDetail(workspaceId, userId, conversationId) {
  return useQuery({
    queryKey: aiKeys.conversation(workspaceId, userId, conversationId),
    queryFn: () => aiService.getConversation(workspaceId, conversationId),
    enabled: Boolean(workspaceId) && Boolean(userId) && Boolean(conversationId),
  });
}

export function useCreateAIConversationMutation(workspaceId, userId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (title) => aiService.createConversation(workspaceId, title),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: aiKeys.conversations(workspaceId, userId) });
    },
  });
}

export function useRenameAIConversationMutation(workspaceId, userId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ conversationId, title }) =>
      aiService.renameConversation(workspaceId, conversationId, title),
    onSuccess: (_conv, vars) => {
      queryClient.invalidateQueries({ queryKey: aiKeys.conversations(workspaceId, userId) });
      queryClient.invalidateQueries({
        queryKey: aiKeys.conversation(workspaceId, userId, vars.conversationId),
      });
    },
  });
}

export function useDeleteAIConversationMutation(workspaceId, userId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (conversationId) => aiService.deleteConversation(workspaceId, conversationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: aiKeys.conversations(workspaceId, userId) });
    },
  });
}

export function useConfirmAIActionMutation(workspaceId, userId, conversationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (actionId) => aiService.confirmAction(workspaceId, actionId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: aiKeys.conversation(workspaceId, userId, conversationId),
      });
      queryClient.invalidateQueries({ queryKey: taskKeys.all(workspaceId) });
      queryClient.invalidateQueries({ queryKey: contactKeys.all(workspaceId) });
      queryClient.invalidateQueries({ queryKey: leadKeys.all(workspaceId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.all(workspaceId) });
    },
  });
}

export function useCancelAIActionMutation(workspaceId, userId, conversationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (actionId) => aiService.cancelAction(workspaceId, actionId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: aiKeys.conversation(workspaceId, userId, conversationId),
      });
    },
  });
}
