import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { analyticsService } from '../services/analyticsService.js';

export const analyticsKeys = {
  overview: (ws, p) => ['analytics', 'overview', ws, p],
  leads: (ws, p) => ['analytics', 'leads', ws, p],
  customers: (ws, p) => ['analytics', 'customers', ws, p],
  followUps: (ws, p) => ['analytics', 'follow-ups', ws, p],
  quotations: (ws, p) => ['analytics', 'quotations', ws, p],
  employees: (ws, p) => ['analytics', 'employees', ws, p],
  industry: (ws) => ['analytics', 'industry', ws],
  savedReports: (ws) => ['analytics', 'saved-reports', ws],
};

export function useCrmOverviewAnalytics(workspaceId, params, enabled = true) {
  return useQuery({
    queryKey: analyticsKeys.overview(workspaceId, params),
    queryFn: () => analyticsService.getOverview(workspaceId, params),
    enabled: Boolean(workspaceId) && enabled,
  });
}

export function useLeadAnalytics(workspaceId, params, enabled = true) {
  return useQuery({
    queryKey: analyticsKeys.leads(workspaceId, params),
    queryFn: () => analyticsService.getLeads(workspaceId, params),
    enabled: Boolean(workspaceId) && enabled,
  });
}

export function useCustomerAnalytics(workspaceId, params, enabled = true) {
  return useQuery({
    queryKey: analyticsKeys.customers(workspaceId, params),
    queryFn: () => analyticsService.getCustomers(workspaceId, params),
    enabled: Boolean(workspaceId) && enabled,
  });
}

export function useFollowUpAnalytics(workspaceId, params, enabled = true) {
  return useQuery({
    queryKey: analyticsKeys.followUps(workspaceId, params),
    queryFn: () => analyticsService.getFollowUps(workspaceId, params),
    enabled: Boolean(workspaceId) && enabled,
  });
}

export function useQuotationAnalytics(workspaceId, params, enabled = true) {
  return useQuery({
    queryKey: analyticsKeys.quotations(workspaceId, params),
    queryFn: () => analyticsService.getQuotations(workspaceId, params),
    enabled: Boolean(workspaceId) && enabled,
  });
}

export function useEmployeePerformance(workspaceId, params, enabled = true) {
  return useQuery({
    queryKey: analyticsKeys.employees(workspaceId, params),
    queryFn: () => analyticsService.getEmployees(workspaceId, params),
    enabled: Boolean(workspaceId) && enabled,
  });
}

export function useIndustryAnalytics(workspaceId, enabled = true) {
  return useQuery({
    queryKey: analyticsKeys.industry(workspaceId),
    queryFn: () => analyticsService.getIndustry(workspaceId),
    enabled: Boolean(workspaceId) && enabled,
  });
}

export function useSavedReports(workspaceId, enabled = true) {
  return useQuery({
    queryKey: analyticsKeys.savedReports(workspaceId),
    queryFn: () => analyticsService.listSavedReports(workspaceId),
    enabled: Boolean(workspaceId) && enabled,
  });
}

export function useRunCustomReport(workspaceId) {
  return useMutation({
    mutationFn: (config) => analyticsService.runCustomReport(workspaceId, config),
  });
}

export function useCreateSavedReport(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => analyticsService.createSavedReport(workspaceId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: analyticsKeys.savedReports(workspaceId) });
    },
  });
}

export function useDeleteSavedReport(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reportId) => analyticsService.deleteSavedReport(workspaceId, reportId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: analyticsKeys.savedReports(workspaceId) });
    },
  });
}
