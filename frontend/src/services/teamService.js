import api from './api';

function buildTeamFormData(payload) {
  const form = new FormData();
  if (payload.tournamentId) form.append('tournamentId', payload.tournamentId);
  if (payload.name !== undefined) form.append('name', payload.name);
  if (payload.shortCode !== undefined) form.append('shortCode', payload.shortCode);
  if (payload.captainName !== undefined) form.append('captainName', payload.captainName);
  if (payload.badgeColor) form.append('badgeColor', payload.badgeColor);
  if (payload.logoFile) form.append('logo', payload.logoFile);
  return form;
}

export const teamService = {
  async list(params = {}) {
    const { data } = await api.get('/teams', { params });
    return data;
  },
  async getById(id) {
    const { data } = await api.get(`/teams/${id}`);
    return data;
  },
  async create(payload) {
    const { data } = await api.post('/teams', buildTeamFormData(payload), {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/teams/${id}`, buildTeamFormData(payload), {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  async remove(id) {
    const { data } = await api.delete(`/teams/${id}`);
    return data;
  },
};
