import axios from 'axios';
export { fieldErrors } from './fieldErrors';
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

// ── Silent refresh ──────────────────────────────────────────────────────────
// A short-lived access token expires every ~15 min. Rather than bounce the user
// to /login mid-task, a 401 triggers a one-shot exchange of the refresh token
// for a new access token, then the original request is retried transparently.
// Concurrent 401s share a single in-flight refresh (single-flight) so we don't
// fire N parallel /auth/refresh calls.
let refreshInFlight = null;

function clearSession() {
  localStorage.removeItem('nexus_token');
  localStorage.removeItem('nexus_refresh');
}

async function performRefresh() {
  const refreshToken = localStorage.getItem('nexus_refresh');
  if (!refreshToken) throw new Error('no refresh token');
  // Bare axios (not `api`) so this call bypasses the interceptors below and
  // can't recurse on its own 401.
  const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, {
    refresh_token: refreshToken,
  });
  if (!data?.access_token) throw new Error('refresh returned no access token');
  localStorage.setItem('nexus_token', data.access_token);
  if (data.refresh_token) localStorage.setItem('nexus_refresh', data.refresh_token);
  return data.access_token;
}

function refreshAccessToken() {
  if (!refreshInFlight) {
    refreshInFlight = performRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

// Response interceptor — silent refresh on 401, else redirect to login.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config || {};
    const url = original.url || '';
    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh');
    const status = error.response?.status;

    if (status === 401 && !isAuthEndpoint && !original._retry) {
      original._retry = true;
      if (localStorage.getItem('nexus_refresh')) {
        try {
          await refreshAccessToken();
          // The request interceptor re-reads the (now refreshed) token from
          // localStorage, so the retry carries the new Authorization header.
          return api(original);
        } catch {
          clearSession();
          if (window.location.pathname !== '/login') {
            window.location.href = '/login';
          }
          return Promise.reject(error);
        }
      }
    }

    if (status === 401 && !isAuthEndpoint) {
      clearSession();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
