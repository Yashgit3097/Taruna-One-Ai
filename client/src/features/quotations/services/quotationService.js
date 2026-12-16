import { apiClient } from '../../../api/apiClient.js';

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      qs.set(key, String(val));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const quotationService = {
  async list(workspaceId, params = {}) {
    const res = await apiClient.get(`/quotations${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getOne(workspaceId, quotationId) {
    const res = await apiClient.get(`/quotations/${quotationId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async create(workspaceId, payload) {
    const res = await apiClient.post('/quotations', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async update(workspaceId, quotationId, payload) {
    const res = await apiClient.patch(`/quotations/${quotationId}`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async remove(workspaceId, quotationId) {
    await apiClient.delete(`/quotations/${quotationId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
  },

  async listActivities(workspaceId, quotationId, params = {}) {
    const res = await apiClient.get(`/quotations/${quotationId}/activities${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async listVersions(workspaceId, quotationId) {
    const res = await apiClient.get(`/quotations/${quotationId}/versions`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.versions;
  },

  async listTemplates(workspaceId) {
    const res = await apiClient.get('/quotation-templates', {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.templates;
  },

  async createTemplate(workspaceId, payload) {
    const res = await apiClient.post('/quotation-templates', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.template;
  },

  async updateTemplate(workspaceId, templateId, payload) {
    const res = await apiClient.patch(`/quotation-templates/${templateId}`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.template;
  },

  async deleteTemplate(workspaceId, templateId) {
    await apiClient.delete(`/quotation-templates/${templateId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
  },

  async listDocuments(workspaceId, quotationId) {
    const res = await apiClient.get(`/quotations/${quotationId}/documents`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.documents;
  },

  async fetchPdfBlob(workspaceId, quotationId, { templateId = null, mode = 'attachment' } = {}) {
    const query = buildQuery({
      templateId: templateId || undefined,
      mode,
    });
    return apiClient.getBlob(`/quotations/${quotationId}/pdf${query}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
  },
};
