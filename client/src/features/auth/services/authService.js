import { apiClient } from '../../../api/apiClient.js';

export const authService = {
  async me() {
    const res = await apiClient.get('/auth/me');
    return res.data.user;
  },

  async register(payload) {
    const res = await apiClient.post('/auth/register', payload);
    return res.data.user;
  },

  async login(payload) {
    const res = await apiClient.post('/auth/login', payload);
    return res.data.user;
  },

  async logout() {
    await apiClient.post('/auth/logout');
  },

  async forgotPassword(payload) {
    const res = await apiClient.post('/auth/forgot-password', payload);
    return res;
  },

  async resetPassword(payload) {
    const res = await apiClient.post('/auth/reset-password', payload);
    return res;
  },
};
