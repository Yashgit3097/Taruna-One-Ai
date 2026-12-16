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

export const leadService = {
  async list(workspaceId, params = {}) {
    const res = await apiClient.get(`/leads${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getOne(workspaceId, leadId) {
    const res = await apiClient.get(`/leads/${leadId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async create(workspaceId, payload) {
    const res = await apiClient.post('/leads', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.lead;
  },

  async update(workspaceId, leadId, payload) {
    const res = await apiClient.patch(`/leads/${leadId}`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.lead;
  },

  async updateStatus(workspaceId, leadId, status) {
    const res = await apiClient.patch(
      `/leads/${leadId}/status`,
      { status },
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.lead;
  },

  async addNote(workspaceId, leadId, note) {
    const res = await apiClient.post(
      `/leads/${leadId}/notes`,
      { note },
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.activity;
  },

  async remove(workspaceId, leadId) {
    await apiClient.delete(`/leads/${leadId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
  },
};
