import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { quotationService } from '../services/quotationService.js';

export const quotationKeys = {
  all: (workspaceId) => ['quotations', workspaceId],
  list: (workspaceId, params) => ['quotations', workspaceId, 'list', params],
  detail: (workspaceId, quotationId) => ['quotations', workspaceId, 'detail', quotationId],
  activities: (workspaceId, quotationId) => ['quotations', workspaceId, 'activities', quotationId],
  versions: (workspaceId, quotationId) => ['quotations', workspaceId, 'versions', quotationId],
  documents: (workspaceId, quotationId) => ['quotations', workspaceId, 'documents', quotationId],
  lifecycle: (workspaceId, quotationId) => ['quotations', workspaceId, 'lifecycle', quotationId],
  templates: (workspaceId, params = {}) => ['quotation-templates', workspaceId, params],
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

export function useQuotationTemplates(workspaceId, params = {}) {
  return useQuery({
    queryKey: quotationKeys.templates(workspaceId, params),
    queryFn: () => quotationService.listTemplates(workspaceId, params),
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

export function useQuotationDocuments(workspaceId, quotationId) {
  return useQuery({
    queryKey: quotationKeys.documents(workspaceId, quotationId),
    queryFn: () => quotationService.listDocuments(workspaceId, quotationId),
    enabled: Boolean(workspaceId && quotationId),
  });
}

export function useFetchQuotationPdf(workspaceId, quotationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ templateId = null, mode = 'attachment' } = {}) =>
      quotationService.fetchPdfBlob(workspaceId, quotationId, { templateId, mode }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quotationKeys.documents(workspaceId, quotationId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.activities(workspaceId, quotationId) });
    },
  });
}

export function useCreateQuotationTemplate(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => quotationService.createTemplate(workspaceId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quotation-templates', workspaceId] });
    },
  });
}

export function useUpdateQuotationTemplate(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ templateId, payload }) =>
      quotationService.updateTemplate(workspaceId, templateId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quotation-templates', workspaceId] });
    },
  });
}

export function useDuplicateQuotationTemplate(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (templateId) => quotationService.duplicateTemplate(workspaceId, templateId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quotation-templates', workspaceId] });
    },
  });
}

export function usePreviewTemplatePdf(workspaceId) {
  return useMutation({
    mutationFn: ({ templateId, payload }) =>
      quotationService.previewTemplatePdf(workspaceId, templateId, payload),
  });
}

export function useDeleteQuotationTemplate(workspaceId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (templateId) => quotationService.deleteTemplate(workspaceId, templateId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quotation-templates', workspaceId] });
    },
  });
}

export function useQuotationLifecycle(workspaceId, quotationId) {
  return useQuery({
    queryKey: quotationKeys.lifecycle(workspaceId, quotationId),
    queryFn: () => quotationService.getLifecycle(workspaceId, quotationId),
    enabled: Boolean(workspaceId && quotationId),
  });
}

export function useSendQuotation(workspaceId, quotationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => quotationService.send(workspaceId, quotationId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quotationKeys.all(workspaceId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.detail(workspaceId, quotationId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.lifecycle(workspaceId, quotationId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.activities(workspaceId, quotationId) });
    },
  });
}

export function useReviseQuotation(workspaceId, quotationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => quotationService.revise(workspaceId, quotationId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quotationKeys.all(workspaceId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.detail(workspaceId, quotationId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.lifecycle(workspaceId, quotationId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.versions(workspaceId, quotationId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.activities(workspaceId, quotationId) });
    },
  });
}

export function useCancelQuotation(workspaceId, quotationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason) => quotationService.cancel(workspaceId, quotationId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quotationKeys.all(workspaceId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.detail(workspaceId, quotationId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.lifecycle(workspaceId, quotationId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.activities(workspaceId, quotationId) });
    },
  });
}

export function useCreatePublicLink(workspaceId, quotationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => quotationService.createPublicLink(workspaceId, quotationId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quotationKeys.lifecycle(workspaceId, quotationId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.activities(workspaceId, quotationId) });
    },
  });
}

export function useRevokePublicLink(workspaceId, quotationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (linkId) => quotationService.revokePublicLink(workspaceId, quotationId, linkId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quotationKeys.lifecycle(workspaceId, quotationId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.activities(workspaceId, quotationId) });
    },
  });
}

export function useRespondToNegotiation(workspaceId, quotationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ negotiationId, payload }) =>
      quotationService.respondToNegotiation(workspaceId, quotationId, negotiationId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: quotationKeys.lifecycle(workspaceId, quotationId) });
      queryClient.invalidateQueries({ queryKey: quotationKeys.activities(workspaceId, quotationId) });
    },
  });
}
