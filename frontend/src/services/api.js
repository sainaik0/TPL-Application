import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const TOKEN_KEY = 'tpl_token';
const ADMIN_CACHE_KEY = 'tpl_cached_admin';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null;
}

export function setStoredToken(token, keepSignedIn = false) {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  if (!token) return;
  if (keepSignedIn) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
  }
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ADMIN_CACHE_KEY);
  sessionStorage.removeItem(ADMIN_CACHE_KEY);
}

export function getCachedAdmin() {
  try {
    const raw =
      localStorage.getItem(ADMIN_CACHE_KEY) || sessionStorage.getItem(ADMIN_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCachedAdmin(admin, keepSignedIn = true) {
  localStorage.removeItem(ADMIN_CACHE_KEY);
  sessionStorage.removeItem(ADMIN_CACHE_KEY);
  if (!admin) return;
  const serialized = JSON.stringify(admin);
  if (keepSignedIn) {
    localStorage.setItem(ADMIN_CACHE_KEY, serialized);
  } else {
    sessionStorage.setItem(ADMIN_CACHE_KEY, serialized);
  }
}

export function isNetworkError(err) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (!err) return false;
  if (err.code === 'ERR_NETWORK' || err.code === 'ECONNABORTED') return true;
  return !err.status && (err.message === 'Network Error' || /network|timeout|failed to fetch/i.test(err.message || ''));
}

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error?.response?.data?.message || error.message || 'Something went wrong.';
    const wrapped = new Error(message);
    wrapped.status = error?.response?.status || null;
    wrapped.data = error?.response?.data || null;
    wrapped.code = error?.code || null;
    return Promise.reject(wrapped);
  }
);

export default api;
