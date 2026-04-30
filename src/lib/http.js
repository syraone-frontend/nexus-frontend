import axios from 'axios';
import i18n from '../i18n/index.js';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1').trim();
export const API_ROOT_URL = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

// ── Error translation ──────────────────────────────────────────────────────
// Backend returns plain `detail` strings (English) — no stable error codes.
// `translateError` returns a localized message based on the structured
// `error_code` field if present, otherwise falls back to the server-provided
// `detail` / `message`, then a generic localized error.
//
// Usage: `toast.error(translateError(err))` inside a catch block.
export function translateError(err) {
  // Network / no-response errors (axios sets `request` but no `response`)
  if (err && err.request && !err.response) {
    return i18n.t('errors:NETWORK_ERROR');
  }

  const data = err?.response?.data;
  const code = data?.error_code;
  let detail = data?.detail ?? data?.message;

  // FastAPI 422 returns `detail: [{loc, msg, ...}]` — flatten to a single string
  if (Array.isArray(detail)) {
    detail = detail.map((d) => d?.msg || (typeof d === 'string' ? d : JSON.stringify(d))).join('; ');
  }

  if (code) {
    return i18n.t(`errors:${code}`, { defaultValue: detail || '' }) || i18n.t('errors:GENERIC_ERROR');
  }

  if (detail) return detail;

  const status = err?.response?.status;
  if (status) {
    const key = `errors:STATUS.${status}`;
    const localized = i18n.t(key);
    if (localized && localized !== key) return localized;
  }

  return err?.message || i18n.t('errors:GENERIC_ERROR');
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// JWT interceptor — attach token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('nexus_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor — redirect to login on 401/403
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/register');
    if (error.response?.status === 401 && !isAuthEndpoint) {
      localStorage.removeItem('nexus_token');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
