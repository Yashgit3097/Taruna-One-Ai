import { apiClient } from '../../../api/apiClient.js';

export const workspaceService = {
  async listMine() {
    const res = await apiClient.get('/workspaces');
    return res.data.workspaces;
  },

  async create(payload) {
    const res = await apiClient.post('/workspaces', payload);
    return res.data.workspace;
  },

  async getOne(workspaceId) {
    const res = await apiClient.get(`/workspaces/${workspaceId}`);
    return res.data.workspace;
  },

  async update(workspaceId, payload) {
    const res = await apiClient.patch(`/workspaces/${workspaceId}`, payload);
    return res.data.workspace;
  },

  async listMembers(workspaceId) {
    const res = await apiClient.get(`/workspaces/${workspaceId}/members`);
    return res.data.members;
  },

  async updateMemberRole(workspaceId, memberId, role) {
    const res = await apiClient.patch(`/workspaces/${workspaceId}/members/${memberId}/role`, {
      role,
    });
    return res.data.member;
  },

  async removeMember(workspaceId, memberId) {
    await apiClient.delete(`/workspaces/${workspaceId}/members/${memberId}`);
  },

  async listInvitations(workspaceId) {
    const res = await apiClient.get(`/workspaces/${workspaceId}/invitations`);
    return res.data.invitations;
  },

  async createInvitation(workspaceId, payload) {
    const res = await apiClient.post(`/workspaces/${workspaceId}/invitations`, payload);
    return res.data;
  },

  async resendInvitation(workspaceId, invitationId) {
    const res = await apiClient.post(
      `/workspaces/${workspaceId}/invitations/${invitationId}/resend`
    );
    return res.data;
  },

  async revokeInvitation(workspaceId, invitationId) {
    const res = await apiClient.delete(`/workspaces/${workspaceId}/invitations/${invitationId}`);
    return res.data.invitation;
  },

  async previewInvitation(token) {
    const res = await apiClient.get(`/invitations/preview?token=${encodeURIComponent(token)}`);
    return res.data.invitation;
  },

  async acceptInvitation(token) {
    const res = await apiClient.post('/invitations/accept', { token });
    return res.data.workspace;
  },
};
