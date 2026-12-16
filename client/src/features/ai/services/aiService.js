import { apiClient } from '../../../api/apiClient.js';
import { clientEnv } from '../../../config/env.js';

export const aiService = {
  async listConversations(workspaceId) {
    const res = await apiClient.get('/ai/conversations', {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data.conversations;
  },

  async createConversation(workspaceId, title) {
    const res = await apiClient.post(
      '/ai/conversations',
      title ? { title } : {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.conversation;
  },

  async getConversation(workspaceId, conversationId) {
    const res = await apiClient.get(`/ai/conversations/${conversationId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
    return res.data;
  },

  async renameConversation(workspaceId, conversationId, title) {
    const res = await apiClient.patch(
      `/ai/conversations/${conversationId}`,
      { title },
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.conversation;
  },

  async deleteConversation(workspaceId, conversationId) {
    await apiClient.delete(`/ai/conversations/${conversationId}`, {
      headers: { 'X-Workspace-Id': workspaceId },
    });
  },

  async confirmAction(workspaceId, actionId) {
    const res = await apiClient.post(
      `/ai/actions/${actionId}/confirm`,
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.action;
  },

  async cancelAction(workspaceId, actionId) {
    const res = await apiClient.post(
      `/ai/actions/${actionId}/cancel`,
      {},
      { headers: { 'X-Workspace-Id': workspaceId } }
    );
    return res.data.action;
  },

  async streamMessage(workspaceId, conversationId, content, { onToken, onDone, onError, signal }) {
    const url = `${clientEnv.apiBaseUrl}/ai/conversations/${conversationId}/messages`;
    const response = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        'X-Workspace-Id': workspaceId,
      },
      body: JSON.stringify({ content, stream: true }),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new Error(payload?.error?.message || `AI request failed (${response.status})`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';

      for (const block of parts) {
        const lines = block.split('\n');
        let eventName = 'message';
        let dataLine = '';
        for (const line of lines) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          if (line.startsWith('data:')) dataLine += line.slice(5).trim();
        }
        if (!dataLine) continue;
        const parsed = JSON.parse(dataLine);
        if (eventName === 'token') onToken?.(parsed.text);
        else if (eventName === 'done') onDone?.(parsed);
        else if (eventName === 'error') onError?.(new Error(parsed.message || 'AI error'));
      }
    }
  },
};
