import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { leadService } from '../services/leadService.js';

export const leadKeys = {
  all: (workspaceId) => ['leads', workspaceId],
  list: (workspaceId, params) => ['leads', workspaceId, 'list', params],
  detail: (workspaceId, leadId) => ['leads', workspaceId, 'detail', leadId],
};

export function useLeads(workspaceId, params = {}) {
  return useQuery({
    queryKey: leadKeys.list(workspaceId, params),
    queryFn: () => leadService.list(workspaceId, params),
    enabled: Boolean(workspaceId),
    placeholderData: (prev) => prev,
  });
}

export function useLeadDetail(workspaceId, leadId) {
  return useQuery({
    queryKey: leadKeys.detail(workspaceId, leadId),
    queryFn: () => leadService.getOne(workspaceId, leadId),
    enabled: Boolean(workspaceId) && Boolean(leadId),
  });
}

export function useCreateLeadMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => leadService.create(workspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leadKeys.all(workspaceId) });
    },
  });
}

export function useUpdateLeadMutation(workspaceId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => leadService.update(workspaceId, leadId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leadKeys.all(workspaceId) });
      if (leadId) {
        queryClient.invalidateQueries({ queryKey: leadKeys.detail(workspaceId, leadId) });
      }
    },
  });
}

export function useUpdateLeadStatusMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ leadId, status }) => leadService.updateStatus(workspaceId, leadId, status),
    onSuccess: (_lead, variables) => {
      queryClient.invalidateQueries({ queryKey: leadKeys.all(workspaceId) });
      queryClient.invalidateQueries({ queryKey: leadKeys.detail(workspaceId, variables.leadId) });
    },
  });
}

export function useAddLeadNoteMutation(workspaceId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (note) => leadService.addNote(workspaceId, leadId, note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leadKeys.detail(workspaceId, leadId) });
    },
  });
}

export function useDeleteLeadMutation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (leadId) => leadService.remove(workspaceId, leadId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leadKeys.all(workspaceId) });
    },
  });
}
