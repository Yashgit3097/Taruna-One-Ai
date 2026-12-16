import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { quotationService } from '../services/quotationService.js';

export const quotationKeys = {
  all: (workspaceId) => ['quotations', workspaceId],
  list: (workspaceId, params) => ['quotations', workspaceId, 'list', params],
  detail: (workspaceId, quotationId) => ['quotations', workspaceId, 'detail', quotationId],
  activities: (workspaceId, quotationId) => ['quotations', workspaceId, 'activities', quotationId],
  versions: (workspaceId, quotationId) => ['quotations', workspaceId, 'versions', quotationId],
  templates: (workspaceId) => ['quotation-templates', workspaceId],
};

export function useQuotations(workspaceId, params = {}) {
  return useQuery({
    queryKey: quotationKeys.list(workspaceId, params),
    queryFn: () => quotationService.list(workspaceId, params),
    enabled: Boolean(workspaceId),
    placeholderData: (prev) => prev,
  });
}

export function useQuotationDetails(workspaceId, quotationId) {
  return useQuery({
    queryKey: quotationKeys.detail(workspaceId, quotationId),
    queryFn: () => quotationService.getOne(workspaceId, quotationId),
    enabled: Boolean(workspaceId) && Boolean(quotationId),
  });
}

export function useQuotationActivities(workspaceId, quotationId) {
  return useQuery({
    queryKey: quotationKeys.activities(workspaceId, quotationId),
    queryFn: () => quotationService.listActivities(workspaceId, quotationId),
    enabled: Boolean(workspaceId) && Boolean(quotationId),
  });
}

export function useQuotationVersions(workspaceId, quotationId) {
  return useQuery({
    queryKey: quotationKeys.versions(workspaceId, quotationId),
    queryFn: () => quotationService.listVersions(workspaceId, quotationId),
    enabled: Boolean(workspaceId) && Boolean(quotationId),
  });
}

export function useQuotationTemplates(workspaceId) {
  return useQuery({
    queryKey: quotationKeys.templates(workspaceId),
    queryFn: () => quotationService.listTemplates(workspaceId),
    enabled: Boolean(workspaceId),
  });
}

export function useCreateQuotation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => quotationService.create(workspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quotationKeys.all(workspaceId) });
    },
  });
}

export function useUpdateQuotation(workspaceId, quotationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => quotationService.update(workspaceId, quotationId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quotationKeys.all(workspaceId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.detail(workspaceId, quotationId) });
      queryClient.invalidateQueries({
        queryKey: quotationKeys.activities(workspaceId, quotationId),
      });
    },
  });
}

export function useDeleteQuotation(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (quotationId) => quotationService.remove(workspaceId, quotationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quotationKeys.all(workspaceId) });
    },
  });
}
