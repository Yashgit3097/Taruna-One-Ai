import { apiClient } from '../../../api/apiClient.js';

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export const communicationService = {
  async listConversations(workspaceId, params = {}) {
    const res = await apiClient.get(`/communications/conversations${buildQuery(params)}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async getConversation(workspaceId, conversationId) {
    const res = await apiClient.get(`/communications/conversations/${conversationId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async startConversation(workspaceId, payload) {
    const res = await apiClient.post('/communications/conversations', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async sendMessage(workspaceId, conversationId, payload) {
    const res = await apiClient.post(
      `/communications/conversations/${conversationId}/messages`,
      payload,
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data;
  },

  async addInternalNote(workspaceId, conversationId, body) {
    const res = await apiClient.post(
      `/communications/conversations/${conversationId}/notes`,
      { body },
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.message;
  },

  async updateConversation(workspaceId, conversationId, payload) {
    const res = await apiClient.patch(
      `/communications/conversations/${conversationId}`,
      payload,
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.conversation;
  },

  async assignConversation(workspaceId, conversationId, assignedUserId) {
    const res = await apiClient.post(
      `/communications/conversations/${conversationId}/assign`,
      { assignedUserId },
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.conversation;
  },

  async summarize(workspaceId, conversationId) {
    const res = await apiClient.post(
      `/communications/conversations/${conversationId}/summarize`,
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data;
  },

  async extractRequirements(workspaceId, conversationId) {
    const res = await apiClient.post(
      `/communications/conversations/${conversationId}/extract-requirements`,
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data;
  },

  async draftReply(workspaceId, conversationId, payload) {
    const res = await apiClient.post(
      `/communications/conversations/${conversationId}/draft-reply`,
      payload,
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data;
  },

  async listChannels(workspaceId) {
    const res = await apiClient.get('/communications/channels', {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.channels || [];
  },

  async createChannel(workspaceId, payload) {
    const res = await apiClient.post('/communications/channels', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.channel;
  },

  async testChannel(workspaceId, channelId) {
    const res = await apiClient.post(
      `/communications/channels/${channelId}/test`,
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.channel;
  },

  async deleteChannel(workspaceId, channelId) {
    await apiClient.delete(`/communications/channels/${channelId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
  },

  async listTemplates(workspaceId, channelType = '') {
    const res = await apiClient.get(
      `/communications/templates${buildQuery({ channelType })}`,
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.templates || [];
  },

  async createTemplate(workspaceId, payload) {
    const res = await apiClient.post('/communications/templates', payload, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.template;
  },

  async deleteTemplate(workspaceId, templateId) {
    await apiClient.delete(`/communications/templates/${templateId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
  },
};
