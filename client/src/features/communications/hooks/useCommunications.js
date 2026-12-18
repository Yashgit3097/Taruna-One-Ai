import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { communicationService } from '../services/communicationService.js';

export const commKeys = {
  conversations: (ws, params) => ['comms', 'conversations', ws, params],
  detail: (ws, id) => ['comms', 'detail', ws, id],
  channels: (ws) => ['comms', 'channels', ws],
  templates: (ws, type = '') => ['comms', 'templates', ws, type],
};

export function useConversations(workspaceId, params = {}) {
  return useQuery({
    queryKey: commKeys.conversations(workspaceId, params),
    queryFn: () => communicationService.listConversations(workspaceId, params),
    enabled: Boolean(workspaceId),
    refetchInterval: 20_000,
  });
}

export function useConversationDetail(workspaceId, conversationId) {
  return useQuery({
    queryKey: commKeys.detail(workspaceId, conversationId),
    queryFn: () => communicationService.getConversation(workspaceId, conversationId),
    enabled: Boolean(workspaceId) && Boolean(conversationId),
    refetchInterval: 15_000,
  });
}

export function useStartConversation(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => communicationService.startConversation(workspaceId, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comms', 'conversations', workspaceId] }),
  });
}

export function useSendMessage(workspaceId, conversationId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => communicationService.sendMessage(workspaceId, conversationId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: commKeys.detail(workspaceId, conversationId) });
      qc.invalidateQueries({ queryKey: ['comms', 'conversations', workspaceId] });
    },
  });
}

export function useAddInternalNote(workspaceId, conversationId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => communicationService.addInternalNote(workspaceId, conversationId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.detail(workspaceId, conversationId) }),
  });
}

export function useUpdateConversation(workspaceId, conversationId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) =>
      communicationService.updateConversation(workspaceId, conversationId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: commKeys.detail(workspaceId, conversationId) });
      qc.invalidateQueries({ queryKey: ['comms', 'conversations', workspaceId] });
    },
  });
}

export function useAssignConversation(workspaceId, conversationId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (assignedUserId) =>
      communicationService.assignConversation(workspaceId, conversationId, assignedUserId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: commKeys.detail(workspaceId, conversationId) });
      qc.invalidateQueries({ queryKey: ['comms', 'conversations', workspaceId] });
    },
  });
}

export function useCommChannels(workspaceId) {
  return useQuery({
    queryKey: commKeys.channels(workspaceId),
    queryFn: () => communicationService.listChannels(workspaceId),
    enabled: Boolean(workspaceId),
  });
}

export function useCreateCommChannel(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => communicationService.createChannel(workspaceId, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.channels(workspaceId) }),
  });
}

export function useTestCommChannel(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (channelId) => communicationService.testChannel(workspaceId, channelId),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.channels(workspaceId) }),
  });
}

export function useDeleteCommChannel(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (channelId) => communicationService.deleteChannel(workspaceId, channelId),
    onSuccess: () => qc.invalidateQueries({ queryKey: commKeys.channels(workspaceId) }),
  });
}

export function useCommTemplates(workspaceId, channelType = '') {
  return useQuery({
    queryKey: commKeys.templates(workspaceId, channelType),
    queryFn: () => communicationService.listTemplates(workspaceId, channelType),
    enabled: Boolean(workspaceId),
  });
}

export function useCreateCommTemplate(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => communicationService.createTemplate(workspaceId, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comms', 'templates', workspaceId] }),
  });
}

export function useDeleteCommTemplate(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (templateId) => communicationService.deleteTemplate(workspaceId, templateId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['comms', 'templates', workspaceId] }),
  });
}
