import { apiClient } from '../../../api/apiClient.js';

export const crmConfigService = {
  async getConfig(workspaceId) {
    const res = await apiClient.get('/workspace/crm-config', {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async listStarters(workspaceId) {
    const res = await apiClient.get('/workspace/crm-setup/starters', {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.starters;
  },

  async generateSetup(workspaceId, payload) {
    const res = await apiClient.post('/workspace/crm-setup/generate', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async approveSetup(workspaceId, proposal) {
    const res = await apiClient.post('/workspace/crm-setup/approve', proposal, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async updateProfile(workspaceId, payload) {
    const res = await apiClient.patch('/workspace/crm-profile', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.profile;
  },

  async createField(workspaceId, payload) {
    const res = await apiClient.post('/workspace/crm-fields', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.field;
  },

  async updateField(workspaceId, fieldId, payload) {
    const res = await apiClient.patch(`/workspace/crm-fields/${fieldId}`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.field;
  },

  async deleteField(workspaceId, fieldId) {
    const res = await apiClient.delete(`/workspace/crm-fields/${fieldId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async createLeadStage(workspaceId, payload) {
    const res = await apiClient.post('/workspace/lead-stages', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.stage;
  },

  async updateLeadStage(workspaceId, stageId, payload) {
    const res = await apiClient.patch(`/workspace/lead-stages/${stageId}`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.stage;
  },

  async deleteLeadStage(workspaceId, stageId) {
    await apiClient.delete(`/workspace/lead-stages/${stageId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
  },

  async createActivityType(workspaceId, payload) {
    const res = await apiClient.post('/workspace/activity-types', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.activityType;
  },

  async updateActivityType(workspaceId, activityTypeId, payload) {
    const res = await apiClient.patch(`/workspace/activity-types/${activityTypeId}`, payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.activityType;
  },

  async deleteActivityType(workspaceId, activityTypeId) {
    await apiClient.delete(`/workspace/activity-types/${activityTypeId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
  },
};
