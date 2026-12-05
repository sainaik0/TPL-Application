import api, { isNetworkError } from './api';
import { offlineStore } from '../utils/offlineStore';

async function cachedGet(cacheKey, requestFn) {
  try {
    const { data } = await requestFn();
    await offlineStore.setCache(cacheKey, data);
    return data;
  } catch (err) {
    if (isNetworkError(err)) {
      const cached = await offlineStore.getCache(cacheKey);
      if (cached !== null) return cached;
    }
    throw err;
  }
}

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
    const key = `teams:list:${JSON.stringify(params)}`;
    return cachedGet(key, () => api.get('/teams', { params }));
  },
  async getById(id) {
    return cachedGet(`teams:${id}`, () => api.get(`/teams/${id}`));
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
