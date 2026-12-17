import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { crmConfigService } from '../services/crmConfigService.js';

export const crmConfigKeys = {
  config: (workspaceId) => ['crm-config', workspaceId],
  starters: (workspaceId) => ['crm-starters', workspaceId],
};

export function useWorkspaceCrmConfig(workspaceId) {
  return useQuery({
    queryKey: crmConfigKeys.config(workspaceId),
    queryFn: () => crmConfigService.getConfig(workspaceId),
    enabled: Boolean(workspaceId),
  });
}

export function useStarterProfiles(workspaceId) {
  return useQuery({
    queryKey: crmConfigKeys.starters(workspaceId),
    queryFn: () => crmConfigService.listStarters(workspaceId),
    enabled: Boolean(workspaceId),
  });
}

export function useGenerateCrmSetup(workspaceId) {
  return useMutation({
    mutationFn: (payload) => crmConfigService.generateSetup(workspaceId, payload),
  });
}

export function useApproveCrmSetup(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (proposal) => crmConfigService.approveSetup(workspaceId, proposal),
    onSuccess: (data) => {
      queryClient.setQueryData(crmConfigKeys.config(workspaceId), data);
    },
  });
}

export function useUpdateCrmProfile(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => crmConfigService.updateProfile(workspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmConfigKeys.config(workspaceId) });
    },
  });
}

export function useCreateCrmField(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => crmConfigService.createField(workspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmConfigKeys.config(workspaceId) });
    },
  });
}

export function useUpdateCrmField(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fieldId, payload }) => crmConfigService.updateField(workspaceId, fieldId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmConfigKeys.config(workspaceId) });
    },
  });
}

export function useDeleteCrmField(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fieldId) => crmConfigService.deleteField(workspaceId, fieldId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmConfigKeys.config(workspaceId) });
    },
  });
}

export function useCreateLeadStage(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => crmConfigService.createLeadStage(workspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmConfigKeys.config(workspaceId) });
    },
  });
}

export function useUpdateLeadStage(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ stageId, payload }) => crmConfigService.updateLeadStage(workspaceId, stageId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmConfigKeys.config(workspaceId) });
    },
  });
}

export function useDeleteLeadStage(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (stageId) => crmConfigService.deleteLeadStage(workspaceId, stageId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmConfigKeys.config(workspaceId) });
    },
  });
}

export function useCreateActivityType(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => crmConfigService.createActivityType(workspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmConfigKeys.config(workspaceId) });
    },
  });
}

export function useUpdateActivityType(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ activityTypeId, payload }) =>
      crmConfigService.updateActivityType(workspaceId, activityTypeId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmConfigKeys.config(workspaceId) });
    },
  });
}

export function useDeleteActivityType(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (activityTypeId) => crmConfigService.deleteActivityType(workspaceId, activityTypeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: crmConfigKeys.config(workspaceId) });
    },
  });
}
