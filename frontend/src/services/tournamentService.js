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

export const tournamentService = {
  async list() {
    return cachedGet('tournaments:list', () => api.get('/tournaments'));
  },
  async getById(id) {
    return cachedGet(`tournaments:${id}`, () => api.get(`/tournaments/${id}`));
  },
  async create(payload) {
    const { data } = await api.post('/tournaments', payload);
    return data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/tournaments/${id}`, payload);
    return data;
  },
  async remove(id) {
    const { data } = await api.delete(`/tournaments/${id}`);
    return data;
  },
};
