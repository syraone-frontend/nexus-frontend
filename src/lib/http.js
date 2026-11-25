import axios from 'axios';
export { fieldErrors } from './fieldErrors';
import i18n from '../i18n/index.js';
import { errorDetail } from './errorDetail';
import { API_BASE_URL } from './apiBase';
import { markUtcTimestamps } from './utcTimestamps';
export { API_ROOT_URL } from './apiBase';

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
  // FastAPI 422 `detail: [{loc, msg, ...}]` and object details come back as one string
  const detail = errorDetail(err);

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

// JWT interceptor — attach token to every request. The token actually sent is
// remembered on the config so a 401 can tell whether storage has a newer one.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('nexus_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config._sentToken = token;
  return config;
});

// ── Silent refresh ──────────────────────────────────────────────────────────
// A short-lived access token expires every ~15 min. Rather than bounce the user
// to /login mid-task, a 401 triggers an exchange of the refresh token for a new
// pair, then the original request is retried transparently.
//
// Refresh tokens are single-use: presenting one twice gets 401 and would sign
// the user out. So refresh is single-flight within a tab (shared promise) AND
// across tabs (Web Locks). Inside the lock the stored token is re-read: if
// another tab or an earlier request already rotated it, that token is reused
// and no second /auth/refresh is sent.
const REFRESH_LOCK = 'nexus-refresh';
const REFRESH_TIMEOUT_MS = 15000;
let refreshInFlight = null;

function clearSession() {
  localStorage.removeItem('nexus_token');
  localStorage.removeItem('nexus_refresh');
}

/** Store a token pair returned by login, refresh or a password change. */
export function storeTokens(data) {
  if (!data?.access_token) return;
  localStorage.setItem('nexus_token', data.access_token);
  if (data.refresh_token) localStorage.setItem('nexus_refresh', data.refresh_token);
}

const isDeactivated = (err) =>
  err?.response?.status === 403 && err?.response?.data?.error_code === 'ACCOUNT_DEACTIVATED';

function redirectToLogin(reason) {
  if (window.location.pathname !== '/login') {
    window.location.href = reason ? `/login?reason=${reason}` : '/login';
  }
}

async function performRefresh(failedAccess) {
  // Another tab (or an earlier request in this tab) may have refreshed while
  // we waited for the lock.
  const current = localStorage.getItem('nexus_token');
  if (current && current !== failedAccess) return current;
  const refreshToken = localStorage.getItem('nexus_refresh');
  if (!refreshToken) throw new Error('no refresh token');
  try {
    // Bare axios (not `api`) so this call bypasses the interceptors below and
    // can't recurse on its own 401.
    // The timeout matters: this call holds the cross-tab lock, so a stalled
    // request would block every other tab's refresh. A timeout is a
    // no-response error, so it keeps the session (see below).
    const { data } = await axios.post(
      `${API_BASE_URL}/auth/refresh`,
      { refresh_token: refreshToken },
      { timeout: REFRESH_TIMEOUT_MS },
    );
    if (!data?.access_token) throw new Error('refresh returned no access token');
    storeTokens(data);
    return data.access_token;
  } catch (err) {
    // Mark failures that should end the session; a network blip should not.
    // Only clear storage if nobody replaced the token while we were waiting.
    err._endsSession = !!err.response || !err.request;
    if (err._endsSession && localStorage.getItem('nexus_refresh') === refreshToken) {
      clearSession();
    }
    throw err;
  }
}

function refreshAccessToken(failedAccess) {
  if (!refreshInFlight) {
    const run = () => performRefresh(failedAccess);
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    const p = locks?.request ? locks.request(REFRESH_LOCK, run) : run();
    refreshInFlight = p.finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

// Response interceptor — silent refresh on 401, else redirect to login.
api.interceptors.response.use(
  (response) => {
    // Blobs/buffers (PDFs) pass through untouched.
    const rt = response.config?.responseType;
    if (rt !== 'blob' && rt !== 'arraybuffer' && response.data != null) {
      response.data = markUtcTimestamps(response.data);
    }
    return response;
  },
  async (error) => {
    const original = error.config || {};
    const url = original.url || '';
    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh');
    const status = error.response?.status;

    // A deactivated account gets 403 ACCOUNT_DEACTIVATED on every call. Sign
    // out with a reason the login page can show. (The 409 variant from
    // session assignment is a per-row error, not this.)
    if (isDeactivated(error) && !isAuthEndpoint) {
      clearSession();
      redirectToLogin('deactivated');
      return Promise.reject(error);
    }

    if (status === 401 && !isAuthEndpoint && !original._retry) {
      original._retry = true;
      // A newer token is already stored (another tab refreshed, or the
      // password was just changed): replay with it instead of refreshing.
      const stored = localStorage.getItem('nexus_token');
      if (stored && stored !== original._sentToken) {
        return api(original);
      }
      if (localStorage.getItem('nexus_refresh')) {
        try {
          await refreshAccessToken(original._sentToken);
          // The request interceptor re-reads the (now refreshed) token from
          // localStorage, so the retry carries the new Authorization header.
          return api(original);
        } catch (refreshErr) {
          if (isDeactivated(refreshErr)) {
            clearSession();
            redirectToLogin('deactivated');
          } else if (refreshErr?._endsSession !== false && !localStorage.getItem('nexus_token')) {
            redirectToLogin();
          } else if (refreshErr?._endsSession !== false) {
            // Storage was rotated by someone else meanwhile: try once more.
            return api(original);
          }
          return Promise.reject(error);
        }
      }
    }

    if (status === 401 && !isAuthEndpoint) {
      // Don't wipe a token another tab stored after this request was sent.
      const stored = localStorage.getItem('nexus_token');
      if (!stored || stored === original._sentToken) {
        clearSession();
        redirectToLogin();
      }
    }
    return Promise.reject(error);
  }
);

export default api;
