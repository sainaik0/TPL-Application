import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
});

export function getStoredToken() {
  return localStorage.getItem('tpl_token') || sessionStorage.getItem('tpl_token') || null;
}

export function setStoredToken(token, keepSignedIn = false) {
  localStorage.removeItem('tpl_token');
  sessionStorage.removeItem('tpl_token');
  if (!token) return;
  if (keepSignedIn) {
    localStorage.setItem('tpl_token', token);
  } else {
    sessionStorage.setItem('tpl_token', token);
  }
}

export function clearStoredToken() {
  localStorage.removeItem('tpl_token');
  sessionStorage.removeItem('tpl_token');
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
    return Promise.reject(wrapped);
  }
);

export default api;
