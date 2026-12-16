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

export const taskService = {
  async list(workspaceId, params = {}) {
    const res = await apiClient.get(`/tasks${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getOne(workspaceId, taskId) {
    const res = await apiClient.get(`/tasks/${taskId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async create(workspaceId, payload) {
    const res = await apiClient.post('/tasks', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.task;
  },

  async update(workspaceId, taskId, payload) {
    const res = await apiClient.patch(`/tasks/${taskId}`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.task;
  },

  async updateStatus(workspaceId, taskId, status, completionNote) {
    const res = await apiClient.patch(
      `/tasks/${taskId}/status`,
      { status, ...(completionNote !== undefined ? { completionNote } : {}) },
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.task;
  },

  async complete(workspaceId, taskId, completionNote) {
    const res = await apiClient.post(
      `/tasks/${taskId}/complete`,
      { completionNote },
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.task;
  },

  async reschedule(workspaceId, taskId, payload) {
    const res = await apiClient.patch(`/tasks/${taskId}/reschedule`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.task;
  },

  async addNote(workspaceId, taskId, note) {
    const res = await apiClient.post(
      `/tasks/${taskId}/notes`,
      { note },
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.activity;
  },

  async remove(workspaceId, taskId) {
    await apiClient.delete(`/tasks/${taskId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
  },
};
