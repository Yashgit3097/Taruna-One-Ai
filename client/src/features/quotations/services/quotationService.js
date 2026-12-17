import { apiClient, ApiError } from '../../../api/apiClient.js';
import { clientEnv } from '../../../config/env.js';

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

  async listTemplates(workspaceId, params = {}) {
    const res = await apiClient.get(`/quotation-templates${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.templates;
  },

  async duplicateTemplate(workspaceId, templateId) {
    const res = await apiClient.post(
      `/quotation-templates/${templateId}/duplicate`,
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.template;
  },

  async previewTemplatePdf(workspaceId, templateId, payload = {}) {
    return apiClient.postBlob(`/quotation-templates/${templateId}/preview-pdf`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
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

  async send(workspaceId, quotationId, payload) {
    const res = await apiClient.post(`/quotations/${quotationId}/send`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async revise(workspaceId, quotationId, payload = {}) {
    const res = await apiClient.post(`/quotations/${quotationId}/revise`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async cancel(workspaceId, quotationId, reason = null) {
    const res = await apiClient.post(
      `/quotations/${quotationId}/cancel`,
      { reason },
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.quotation;
  },

  async getLifecycle(workspaceId, quotationId) {
    const res = await apiClient.get(`/quotations/${quotationId}/lifecycle`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async createPublicLink(workspaceId, quotationId, payload = {}) {
    const res = await apiClient.post(`/quotations/${quotationId}/public-links`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async revokePublicLink(workspaceId, quotationId, linkId) {
    const res = await apiClient.delete(`/quotations/${quotationId}/public-links/${linkId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.link;
  },

  async respondToNegotiation(workspaceId, quotationId, negotiationId, payload) {
    const res = await apiClient.patch(
      `/quotations/${quotationId}/negotiations/${negotiationId}`,
      payload,
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.negotiation;
  },

  async changeTemplate(workspaceId, quotationId, templateId) {
    const res = await apiClient.patch(
      `/quotations/${quotationId}/template`,
      { templateId },
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.quotation;
  },

  // --- Public Customer Portal (token-authenticated, no workspace header) ---
  async getPublicQuotation(token) {
    const res = await fetch(`${clientEnv.apiBaseUrl}/public/quotations/${encodeURIComponent(token)}`);
    const payload = await res.json();
    if (!res.ok) {
      throw new ApiError(
        payload?.error?.message || 'Unable to load quotation',
        res.status,
        payload?.error?.code
      );
    }
    return payload.data;
  },

  async fetchPublicPdfBlob(token, mode = 'attachment') {
    const res = await fetch(
      `${clientEnv.apiBaseUrl}/public/quotations/${encodeURIComponent(token)}/pdf?mode=${mode}`
    );
    if (!res.ok) {
      const payload = await res.json().catch(() => null);
      throw new ApiError(
        payload?.error?.message || 'Unable to generate PDF',
        res.status,
        payload?.error?.code
      );
    }
    const blob = await res.blob();
    const disposition = res.headers.get('content-disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/i);
    return { blob, fileName: match ? match[1] : 'quotation.pdf' };
  },

  async acceptPublicQuotation(token, body) {
    const res = await fetch(
      `${clientEnv.apiBaseUrl}/public/quotations/${encodeURIComponent(token)}/accept`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );
    const payload = await res.json();
    if (!res.ok) {
      throw new ApiError(
        payload?.error?.message || 'Unable to accept quotation',
        res.status,
        payload?.error?.code
      );
    }
    return payload.data;
  },

  async rejectPublicQuotation(token, body) {
    const res = await fetch(
      `${clientEnv.apiBaseUrl}/public/quotations/${encodeURIComponent(token)}/reject`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );
    const payload = await res.json();
    if (!res.ok) {
      throw new ApiError(
        payload?.error?.message || 'Unable to decline quotation',
        res.status,
        payload?.error?.code
      );
    }
    return payload.data;
  },

  async submitPublicNegotiation(token, body) {
    const res = await fetch(
      `${clientEnv.apiBaseUrl}/public/quotations/${encodeURIComponent(token)}/negotiations`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );
    const payload = await res.json();
    if (!res.ok) {
      throw new ApiError(
        payload?.error?.message || 'Unable to submit change request',
        res.status,
        payload?.error?.code
      );
    }
    return payload.data;
  },
};
