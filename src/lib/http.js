import axios from 'axios';
export { fieldErrors } from './fieldErrors';
import i18n from '../i18n/index.js';
import { errorDetail } from './errorDetail';
import { API_BASE_URL } from './apiBase';
export { API_ROOT_URL } from './apiBase';

// ── Error translation ──────────────────────────────────────────────────────
// Every backend error is `{ detail, error_code, ...extras }`. `detail` is
// English and may be reworded at any time, so the message is chosen by
// `error_code`; `detail` is only the fallback when a code has no translation.
// Top-level extras (used/limit, missing, …) are passed to the translation so
// messages can interpolate them. Edge-proxy errors (HTML 429/413/502/504) and
// unknown routes carry no code and fall back to the HTTP status.
//
// Usage: `toast.error(translateError(err))` inside a catch block.
export function translateError(err) {
  // Network / no-response errors (axios sets `request` but no `response`)
  if (err && err.request && !err.response) {
    return i18n.t('errors:NETWORK_ERROR');
  }

  const data = err?.response?.data;
  const body = data && typeof data === 'object' ? data : null;
  const code = body?.error_code;
  // FastAPI 422 `detail: [{loc, msg, ...}]` and object details come back as one string
  const detail = errorDetail(err);
  const status = err?.response?.status;

  let message;
  if (code === 'VALIDATION_ERROR' && Array.isArray(body.detail)) {
    // A request-validation list: the backend's one-line `message` names the
    // field, which helps more than "check the highlighted fields" on forms
    // that don't highlight anything.
    message = body.message || detail || i18n.t('errors:VALIDATION_ERROR');
  } else if (code) {
    // `detail` is left out so a code's text can't accidentally read it.
    const { detail: _detail, ...extras } = body;
    message = i18n.t(`errors:${code}`, { ...extras, defaultValue: detail || '' })
      || i18n.t('errors:GENERIC_ERROR');
  } else if (detail) {
    message = detail;
  } else {
    const key = `errors:STATUS.${status}`;
    const localized = status ? i18n.t(key) : null;
    message = localized && localized !== key
      ? localized
      : err?.message || i18n.t('errors:GENERIC_ERROR');
  }

  // A 5xx carries a request id: show it so support can find the server log.
  const requestId = body?.request_id || err?.response?.headers?.['x-request-id'];
  if (status >= 500 && requestId) {
    message += ` ${i18n.t('errors:REQUEST_REF', { id: requestId, defaultValue: '(Ref: {{id}})' })}`;
  }
  return message;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const TOKEN_KEY = 'nexus_token';
const REFRESH_KEY = 'nexus_refresh';
const REFRESH_LOCK = 'nexus-refresh';

const bearer = (token) => `Bearer ${token}`;
const tokenFromHeader = (value) =>
  typeof value === 'string' && value.startsWith('Bearer ') ? value.slice(7) : null;

// JWT interceptor — attach the stored token to every request, unless the
// caller set one explicitly (logout sends its token before storage is
// cleared). The token actually sent is remembered on the config so the
// response interceptor can tell whether storage has a newer one since.
api.interceptors.request.use((config) => {
  const headers = config.headers || (config.headers = {});
  const explicit = tokenFromHeader(headers.Authorization);
  const token = explicit || localStorage.getItem(TOKEN_KEY);
  if (token && !explicit) headers.Authorization = bearer(token);
  config._sentToken = token || null;
  return config;
});

// ── Session handling ────────────────────────────────────────────────────────
// Dev backend rules (API changes #2, #3, #5):
//   401 SESSION_EXPIRED       access token expired → refresh once, replay
//   401 UNAUTHORIZED          token revoked (logout, password change,
//   401 ACCOUNT_UNAVAILABLE   deactivation) or account deleted → sign out,
//                             never refresh
//   403 ACCOUNT_DEACTIVATED   signed-in account deactivated → sign out with a
//                             reason. (409 ACCOUNT_DEACTIVATED is a form error
//                             about a *target* candidate and is left alone.)
// Refresh tokens are single-use, so two tabs must never refresh with the same
// one: the refresh runs under a cross-tab Web Lock, and re-reads storage first
// in case another tab already rotated the pair.
let refreshInFlight = null;

export function loginRedirectPath(reason) {
  return reason ? `/login?reason=${encodeURIComponent(reason)}` : '/login';
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

function goToLogin(reason) {
  if (window.location.pathname !== '/login') {
    window.location.href = loginRedirectPath(reason);
  }
}

// Sign out after `failedToken` was refused — unless storage already holds a
// different token (another tab signed in or refreshed), which must be kept.
function signOut(failedToken, reason) {
  const stored = localStorage.getItem(TOKEN_KEY);
  if (stored && failedToken && stored !== failedToken) return;
  clearSession();
  goToLogin(reason);
}

async function performRefresh(failedToken) {
  // Another tab (or an earlier request in this one) may have refreshed while
  // we waited for the lock: use its token instead of spending ours.
  const current = localStorage.getItem(TOKEN_KEY);
  if (current && current !== failedToken) return current;

  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) throw new Error('no refresh token');
  try {
    // Bare axios (not `api`) so this call bypasses the interceptors below and
    // can't recurse on its own 401.
    const { data } = await axios.post(`${API_BASE_URL}/auth/refresh`, {
      refresh_token: refreshToken,
    });
    if (!data?.access_token) throw new Error('refresh returned no access token');
    localStorage.setItem(TOKEN_KEY, data.access_token);
    if (data.refresh_token) localStorage.setItem(REFRESH_KEY, data.refresh_token);
    return data.access_token;
  } catch (err) {
    // Lost the race to another tab: it already stored a newer pair, keep it.
    if (localStorage.getItem(REFRESH_KEY) !== refreshToken) {
      err.keepSession = true;
    }
    throw err;
  }
}

function refreshAccessToken(failedToken) {
  if (!refreshInFlight) {
    const run = () => performRefresh(failedToken);
    const locked = typeof navigator !== 'undefined' && navigator.locks?.request
      ? navigator.locks.request(REFRESH_LOCK, run)
      : run();
    refreshInFlight = Promise.resolve(locked).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

function isAuthEndpoint(config) {
  const url = config.url || '';
  if (url.includes('/auth/login') || url.includes('/auth/refresh') || url.includes('/auth/logout')) {
    return true;
  }
  // A signed-in register (staff creating a user) should refresh like any
  // other call; only the anonymous self-registration path is exempt.
  return url.includes('/auth/register') && !config._sentToken;
}

function replay(config, token) {
  config.headers = config.headers || {};
  config.headers.Authorization = bearer(token);
  config._sentToken = token;
  return api(config);
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config || {};
    const status = error.response?.status;
    const code = error.response?.data?.error_code;

    if (isAuthEndpoint(config)) return Promise.reject(error);

    if (status === 403 && code === 'ACCOUNT_DEACTIVATED') {
      clearSession();
      goToLogin('deactivated');
      return Promise.reject(error);
    }

    if (status !== 401) return Promise.reject(error);

    const sent = config._sentToken;
    if (config._retry) {
      signOut(sent);
      return Promise.reject(error);
    }
    config._retry = true;

    // Storage already has a newer token (password change, or another tab
    // refreshed or signed in): the request failed only because it carried
    // the old one.
    const stored = localStorage.getItem(TOKEN_KEY);
    if (stored && stored !== sent) return replay(config, stored);

    // Only an expired token is worth a refresh. A 401 without a code comes
    // from the prod backend, where every 401 meant "expired".
    if (code === 'SESSION_EXPIRED' || !code) {
      try {
        const token = await refreshAccessToken(sent);
        return replay(config, token);
      } catch (refreshError) {
        if (refreshError?.keepSession) return Promise.reject(error);
        // A network failure says nothing about the session: stay signed in.
        if (refreshError?.request && !refreshError.response) return Promise.reject(error);
        const refreshCode = refreshError?.response?.data?.error_code;
        if (refreshError?.response?.status === 403 && refreshCode === 'ACCOUNT_DEACTIVATED') {
          clearSession();
          goToLogin('deactivated');
          return Promise.reject(error);
        }
      }
    }

    signOut(sent);
    return Promise.reject(error);
  }
);

export default api;
