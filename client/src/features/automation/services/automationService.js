import { apiClient } from '../../../api/apiClient.js';

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export const automationService = {
  async getIntelligence(workspaceId) {
    const res = await apiClient.get('/crm/follow-ups/intelligence', {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getInbox(workspaceId, params = {}) {
    const res = await apiClient.get(`/crm/follow-ups/inbox${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getLeadIntelligence(workspaceId, leadId) {
    const res = await apiClient.get(`/crm/leads/${leadId}/intelligence`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getContactIntelligence(workspaceId, contactId) {
    const res = await apiClient.get(`/crm/contacts/${contactId}/intelligence`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async dismissRecommendation(workspaceId, entityType, entityId, recommendationKey) {
    const res = await apiClient.post(
      `/crm/${entityType}/${entityId}/recommendations/dismiss`,
      { recommendationKey },
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data;
  },

  async convertRecommendation(workspaceId, entityType, entityId, payload) {
    const res = await apiClient.post(
      `/crm/${entityType}/${entityId}/recommendations/convert`,
      payload,
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data;
  },

  async listRuleTemplates(workspaceId) {
    const res = await apiClient.get('/workspace/automation-rules/templates', {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.templates || [];
  },

  async listRules(workspaceId) {
    const res = await apiClient.get('/workspace/automation-rules', {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.rules || [];
  },

  async createRule(workspaceId, payload) {
    const res = await apiClient.post('/workspace/automation-rules', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.rule;
  },

  async updateRule(workspaceId, ruleId, payload) {
    const res = await apiClient.patch(`/workspace/automation-rules/${ruleId}`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.rule;
  },

  async deleteRule(workspaceId, ruleId) {
    await apiClient.delete(`/workspace/automation-rules/${ruleId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
  },

  async listExecutions(workspaceId, ruleId) {
    const res = await apiClient.get(`/workspace/automation-rules/${ruleId}/executions`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.executions || [];
  },

  async runAutomationNow(workspaceId) {
    const res = await apiClient.post(
      '/workspace/automation-rules/run',
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data;
  },

  async listWorkflowTemplates(workspaceId) {
    const res = await apiClient.get('/workspace/automation-rules/workflow-templates', {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.templates || [];
  },

  async getRule(workspaceId, ruleId) {
    const res = await apiClient.get(`/workspace/automation-rules/${ruleId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.rule;
  },

  async validateWorkflow(workspaceId, ruleId, workflowDefinition) {
    const res = await apiClient.post(
      `/workspace/automation-rules/${ruleId}/validate`,
      { workflowDefinition },
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data;
  },

  async dryRunWorkflow(workspaceId, ruleId, payload) {
    const res = await apiClient.post(
      `/workspace/automation-rules/${ruleId}/dry-run`,
      payload,
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data;
  },

  async publishWorkflow(workspaceId, ruleId) {
    const res = await apiClient.post(
      `/workspace/automation-rules/${ruleId}/publish`,
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.rule;
  },

  async pauseWorkflow(workspaceId, ruleId) {
    const res = await apiClient.post(
      `/workspace/automation-rules/${ruleId}/pause`,
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.rule;
  },

  async archiveWorkflow(workspaceId, ruleId) {
    const res = await apiClient.post(
      `/workspace/automation-rules/${ruleId}/archive`,
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.rule;
  },

  async duplicateWorkflow(workspaceId, ruleId) {
    const res = await apiClient.post(
      `/workspace/automation-rules/${ruleId}/duplicate`,
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.rule;
  },

  async retryExecution(workspaceId, executionId) {
    const res = await apiClient.post(
      `/workspace/automation-rules/executions/${executionId}/retry`,
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data;
  },
};
