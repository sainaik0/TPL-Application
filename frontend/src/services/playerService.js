import api from './api';

function buildPlayerFormData(payload) {
  const form = new FormData();
  if (payload.teamId) form.append('teamId', payload.teamId);
  if (payload.name !== undefined) form.append('name', payload.name);
  if (payload.jerseyNumber !== undefined) form.append('jerseyNumber', payload.jerseyNumber);
  if (payload.role !== undefined) form.append('role', payload.role);
  if (payload.badgeColor) form.append('badgeColor', payload.badgeColor);
  if (payload.photoFile) form.append('photo', payload.photoFile);
  return form;
}

export const playerService = {
  async list(params = {}) {
    const { data } = await api.get('/players', { params });
    return data;
  },
  async getById(id) {
    const { data } = await api.get(`/players/${id}`);
    return data;
  },
  async create(payload) {
    const { data } = await api.post('/players', buildPlayerFormData(payload), {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/players/${id}`, buildPlayerFormData(payload), {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  async remove(id) {
    const { data } = await api.delete(`/players/${id}`);
    return data;
  },
};
