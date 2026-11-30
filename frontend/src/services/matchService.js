import api from './api';

export const matchService = {
  async getPublicSummary(params = {}) {
    const { data } = await api.get('/matches/public/summary', { params });
    return data;
  },
  async getAdminDashboard(params = {}) {
    const { data } = await api.get('/matches/admin/dashboard', { params });
    return data;
  },
  async list(params = {}) {
    const { data } = await api.get('/matches', { params });
    return data;
  },
  async getById(id) {
    const { data } = await api.get(`/matches/${id}`);
    return data;
  },
  async create(payload) {
    const { data } = await api.post('/matches', payload);
    return data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/matches/${id}`, payload);
    return data;
  },
  async remove(id) {
    const { data } = await api.delete(`/matches/${id}`);
    return data;
  },
  async getTossAndXI(id) {
    const { data } = await api.get(`/matches/${id}/toss-xi`);
    return data;
  },
  async saveTossAndXI(id, payload) {
    const { data } = await api.put(`/matches/${id}/toss-xi`, payload);
    return data;
  },
  async declareResult(id, payload) {
    const { data } = await api.post(`/matches/${id}/result`, payload);
    return data;
  },
};
