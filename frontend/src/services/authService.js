import api from './api';

export const authService = {
  async getSetupStatus() {
    const { data } = await api.get('/auth/setup-status');
    return data;
  },
  async getLoginStatus(username = '') {
    const params = username ? { username } : {};
    const { data } = await api.get('/auth/login-status', { params });
    return data;
  },
  async setupInitialAdmin(payload) {
    const { data } = await api.post('/auth/setup', payload);
    return data;
  },
  async login(payload) {
    const { data } = await api.post('/auth/login', payload);
    return data;
  },
  async me() {
    const { data } = await api.get('/auth/me');
    return data;
  },
  async changePassword(payload) {
    const { data } = await api.post('/auth/change-password', payload);
    return data;
  },
};
