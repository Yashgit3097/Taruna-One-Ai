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

export const contactService = {
  async list(workspaceId, params = {}) {
    const res = await apiClient.get(`/contacts${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getOne(workspaceId, contactId) {
    const res = await apiClient.get(`/contacts/${contactId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async create(workspaceId, payload) {
    const res = await apiClient.post('/contacts', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.contact;
  },

  async update(workspaceId, contactId, payload) {
    const res = await apiClient.patch(`/contacts/${contactId}`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.contact;
  },

  async addNote(workspaceId, contactId, note) {
    const res = await apiClient.post(
      `/contacts/${contactId}/notes`,
      { note },
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.activity;
  },

  async remove(workspaceId, contactId) {
    await apiClient.delete(`/contacts/${contactId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
  },
};
