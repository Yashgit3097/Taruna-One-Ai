import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { automationService } from '../services/automationService.js';

export const automationKeys = {
  intelligence: (workspaceId) => ['crm-intelligence', workspaceId],
  inbox: (workspaceId, params) => ['follow-up-inbox', workspaceId, params],
  leadIntel: (workspaceId, leadId) => ['lead-intelligence', workspaceId, leadId],
  contactIntel: (workspaceId, contactId) => ['contact-intelligence', workspaceId, contactId],
  templates: (workspaceId) => ['automation-templates', workspaceId],
  rules: (workspaceId) => ['automation-rules', workspaceId],
  executions: (workspaceId, ruleId) => ['automation-executions', workspaceId, ruleId],
};

export function useWorkspaceIntelligence(workspaceId, enabled = true) {
  return useQuery({
    queryKey: automationKeys.intelligence(workspaceId),
    queryFn: () => automationService.getIntelligence(workspaceId),
    enabled: Boolean(workspaceId) && enabled,
  });
}

export function useFollowUpInbox(workspaceId, params = {}) {
  return useQuery({
    queryKey: automationKeys.inbox(workspaceId, params),
    queryFn: () => automationService.getInbox(workspaceId, params),
    enabled: Boolean(workspaceId),
  });
}

export function useLeadIntelligence(workspaceId, leadId) {
  return useQuery({
    queryKey: automationKeys.leadIntel(workspaceId, leadId),
    queryFn: () => automationService.getLeadIntelligence(workspaceId, leadId),
    enabled: Boolean(workspaceId) && Boolean(leadId),
  });
}

export function useContactIntelligence(workspaceId, contactId) {
  return useQuery({
    queryKey: automationKeys.contactIntel(workspaceId, contactId),
    queryFn: () => automationService.getContactIntelligence(workspaceId, contactId),
    enabled: Boolean(workspaceId) && Boolean(contactId),
  });
}

export function useDismissRecommendation(workspaceId, entityType, entityId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (recommendationKey) =>
      automationService.dismissRecommendation(workspaceId, entityType, entityId, recommendationKey),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: automationKeys.leadIntel(workspaceId, entityId) });
      qc.invalidateQueries({ queryKey: automationKeys.contactIntel(workspaceId, entityId) });
      qc.invalidateQueries({ queryKey: automationKeys.intelligence(workspaceId) });
    },
  });
}

export function useConvertRecommendation(workspaceId, entityType, entityId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) =>
      automationService.convertRecommendation(workspaceId, entityType, entityId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: automationKeys.leadIntel(workspaceId, entityId) });
      qc.invalidateQueries({ queryKey: automationKeys.contactIntel(workspaceId, entityId) });
      qc.invalidateQueries({ queryKey: automationKeys.intelligence(workspaceId) });
      qc.invalidateQueries({ queryKey: ['tasks', workspaceId] });
    },
  });
}

export function useAutomationRuleTemplates(workspaceId) {
  return useQuery({
    queryKey: automationKeys.templates(workspaceId),
    queryFn: () => automationService.listRuleTemplates(workspaceId),
    enabled: Boolean(workspaceId),
  });
}

export function useAutomationRules(workspaceId) {
  return useQuery({
    queryKey: automationKeys.rules(workspaceId),
    queryFn: () => automationService.listRules(workspaceId),
    enabled: Boolean(workspaceId),
  });
}

export function useCreateAutomationRule(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => automationService.createRule(workspaceId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: automationKeys.rules(workspaceId) });
    },
  });
}

export function useUpdateAutomationRule(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ruleId, payload }) => automationService.updateRule(workspaceId, ruleId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: automationKeys.rules(workspaceId) });
    },
  });
}

export function useDeleteAutomationRule(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ruleId) => automationService.deleteRule(workspaceId, ruleId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: automationKeys.rules(workspaceId) });
    },
  });
}

export function useRuleExecutions(workspaceId, ruleId) {
  return useQuery({
    queryKey: automationKeys.executions(workspaceId, ruleId),
    queryFn: () => automationService.listExecutions(workspaceId, ruleId),
    enabled: Boolean(workspaceId) && Boolean(ruleId),
  });
}

export function useRunAutomationNow(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => automationService.runAutomationNow(workspaceId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: automationKeys.rules(workspaceId) });
      qc.invalidateQueries({ queryKey: automationKeys.intelligence(workspaceId) });
    },
  });
}

export function useWorkflowTemplates(workspaceId) {
  return useQuery({
    queryKey: ['workflow-templates', workspaceId],
    queryFn: () => automationService.listWorkflowTemplates(workspaceId),
    enabled: Boolean(workspaceId),
  });
}

export function useWorkflowRule(workspaceId, ruleId) {
  return useQuery({
    queryKey: ['workflow-rule', workspaceId, ruleId],
    queryFn: () => automationService.getRule(workspaceId, ruleId),
    enabled: Boolean(workspaceId) && Boolean(ruleId),
  });
}

export function useValidateWorkflow(workspaceId, ruleId) {
  return useMutation({
    mutationFn: (workflowDefinition) =>
      automationService.validateWorkflow(workspaceId, ruleId, workflowDefinition),
  });
}

export function useDryRunWorkflow(workspaceId, ruleId) {
  return useMutation({
    mutationFn: (payload) => automationService.dryRunWorkflow(workspaceId, ruleId, payload),
  });
}

export function usePublishWorkflow(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ruleId) => automationService.publishWorkflow(workspaceId, ruleId),
    onSuccess: (_data, ruleId) => {
      qc.invalidateQueries({ queryKey: automationKeys.rules(workspaceId) });
      qc.invalidateQueries({ queryKey: ['workflow-rule', workspaceId, ruleId] });
    },
  });
}

export function usePauseWorkflow(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ruleId) => automationService.pauseWorkflow(workspaceId, ruleId),
    onSuccess: (_data, ruleId) => {
      qc.invalidateQueries({ queryKey: automationKeys.rules(workspaceId) });
      qc.invalidateQueries({ queryKey: ['workflow-rule', workspaceId, ruleId] });
    },
  });
}

export function useArchiveWorkflow(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ruleId) => automationService.archiveWorkflow(workspaceId, ruleId),
    onSuccess: (_data, ruleId) => {
      qc.invalidateQueries({ queryKey: automationKeys.rules(workspaceId) });
      qc.invalidateQueries({ queryKey: ['workflow-rule', workspaceId, ruleId] });
    },
  });
}

export function useDuplicateWorkflow(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ruleId) => automationService.duplicateWorkflow(workspaceId, ruleId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: automationKeys.rules(workspaceId) });
    },
  });
}

export function useRetryExecution(workspaceId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (executionId) => automationService.retryExecution(workspaceId, executionId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: automationKeys.rules(workspaceId) });
    },
  });
}
