import axios from 'axios';

function resolveApiBaseUrl() {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  if (typeof window !== 'undefined' && window.location.port && ['5173', '5174', '4173'].includes(window.location.port)) {
    return `${window.location.protocol}//${window.location.hostname}:3000/api`;
  }
  return '/api';
}

export function resolveWsUrl(token) {
  const apiBase = resolveApiBaseUrl();
  if (apiBase.startsWith('http://') || apiBase.startsWith('https://')) {
    const u = new URL(apiBase);
    const proto = u.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${u.host}/ws?token=${encodeURIComponent(token)}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
}

const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: 15_000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('tts_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      const msg = error.response?.data?.message || '';
      if (msg) {
        try { sessionStorage.setItem('tts_kick_notice', msg); } catch { /* ignore */ }
      }
      localStorage.removeItem('tts_token');
      localStorage.removeItem('tts_user');
      if (window.location.pathname !== '/dang-nhap') window.location.href = '/dang-nhap';
    }
    return Promise.reject(error);
  },
);

export function apiError(error, fallback = 'Không thể kết nối máy chủ.') {
  const response = error.response?.data;
  const fieldErrors = response?.details?.fieldErrors;
  const firstFieldError = fieldErrors && Object.values(fieldErrors).flat().find(Boolean);
  return firstFieldError ? `${response.message} ${firstFieldError}` : (response?.message || fallback);
}

export default api;
