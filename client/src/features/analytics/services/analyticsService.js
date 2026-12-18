import { apiClient } from '../../../api/apiClient.js';
import { clientEnv } from '../../../config/env.js';

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export const analyticsService = {
  async getOverview(workspaceId, params = {}) {
    const res = await apiClient.get(`/analytics/crm-overview${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getLeads(workspaceId, params = {}) {
    const res = await apiClient.get(`/analytics/leads${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getCustomers(workspaceId, params = {}) {
    const res = await apiClient.get(`/analytics/customers${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getFollowUps(workspaceId, params = {}) {
    const res = await apiClient.get(`/analytics/follow-ups${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getQuotations(workspaceId, params = {}) {
    const res = await apiClient.get(`/analytics/quotations${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getEmployees(workspaceId, params = {}) {
    const res = await apiClient.get(`/analytics/employees${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getIndustry(workspaceId) {
    const res = await apiClient.get('/analytics/industry', {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async runCustomReport(workspaceId, config) {
    const res = await apiClient.post('/analytics/custom-reports/run', config, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async listSavedReports(workspaceId) {
    const res = await apiClient.get('/analytics/custom-reports', {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.reports || [];
  },

  async createSavedReport(workspaceId, payload) {
    const res = await apiClient.post('/analytics/custom-reports', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.report;
  },

  async deleteSavedReport(workspaceId, reportId) {
    await apiClient.delete(`/analytics/custom-reports/${reportId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
  },

  async exportCsv(workspaceId, params = {}) {
    const res = await fetch(
      `${clientEnv.API_BASE_URL}/analytics/export${buildQuery(params)}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: { 'X-Workspace-Id': workspaceId },
      }
    );
    if (!res.ok) throw new Error('Failed to export CSV');
    return res.blob();
  },
};
