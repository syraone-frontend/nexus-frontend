import { create } from 'zustand';
import api from '../lib/http';
import i18n from '../i18n/index.js';
import { hydrateLanguageFromUser } from '../i18n/hydrate';
import { errorDetail } from '../lib/errorDetail';

const LOGOUT_REVOKE_TIMEOUT_MS = 2000;

function formatAuthError(err) {
  if (!err) return i18n.t('auth:errors.loginFailed');
  if (err.code === 'ERR_NETWORK' || err.message === 'Network Error') {
    return i18n.t('auth:errors.networkError');
  }
  const status = err.response?.status;
  // Translate known codes first so the Arabic UI doesn't show English `detail`.
  const code = err.response?.data?.error_code;
  if (code === 'INVALID_CREDENTIALS') return i18n.t('auth:errors.invalidCredentials');
  if (code && code !== 'VALIDATION_ERROR' && i18n.exists(`errors:${code}`)) {
    return i18n.t(`errors:${code}`);
  }
  // The edge proxy answers 429 with an HTML page, not JSON
  if (status === 429) return i18n.t('errors:RATE_LIMITED');
  const detail = errorDetail(err);
  if (detail) return detail;
  if (status === 401) return i18n.t('auth:errors.invalidCredentials');
  if (status === 403) return i18n.t('auth:errors.accountNotPermitted');
  if (status === 404) return i18n.t('auth:errors.loginEndpointNotFound');
  if (status >= 500) return i18n.t('auth:errors.serverError');
  return err.message || i18n.t('auth:errors.loginFailed');
}

const useAuthStore = create((set) => ({
  user: null,
  token: localStorage.getItem('nexus_token'),
  isLoading: false,
  error: null,
  // Set when /auth/me failed for a reason that doesn't end the session
  userLoadError: null,

  clearError: () => set({ error: null }),

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await api.post('/auth/login', { email, password });
      if (!data?.access_token) {
        throw new Error(i18n.t('auth:errors.noToken'));
      }
      localStorage.setItem('nexus_token', data.access_token);
      if (data.refresh_token) {
        localStorage.setItem('nexus_refresh', data.refresh_token);
      }
      set({ token: data.access_token });
      try {
        const userResp = await api.get('/auth/me');
        set({ user: userResp.data, isLoading: false });
        hydrateLanguageFromUser(userResp.data);
      } catch (meErr) {
        localStorage.removeItem('nexus_token');
        localStorage.removeItem('nexus_refresh');
        set({ token: null, user: null, isLoading: false, error: formatAuthError(meErr) });
        throw meErr;
      }
    } catch (err) {
      set({ error: formatAuthError(err), isLoading: false });
      throw err;
    }
  },

  logout: async () => {
    // Best-effort server-side revoke (bumps token_version, killing the refresh
    // token). The token is read and sent explicitly because axios runs the
    // request interceptor after the cleanup below, when storage is already
    // empty. Wait at most LOGOUT_REVOKE_TIMEOUT_MS so a slow server can't
    // trap the user.
    const token = localStorage.getItem('nexus_token');
    if (token) {
      const revoke = api.post('/auth/logout', null, { headers: { Authorization: `Bearer ${token}` } });
      const timeout = new Promise((resolve) => setTimeout(resolve, LOGOUT_REVOKE_TIMEOUT_MS));
      try {
        await Promise.race([revoke, timeout]);
      } catch {
        // Expired or already-revoked token: local sign-out still proceeds.
      }
    }
    localStorage.removeItem('nexus_token');
    localStorage.removeItem('nexus_refresh');
    set({ user: null, token: null });
    window.location.href = '/login';
  },

  fetchUser: async () => {
    set({ userLoadError: null });
    try {
      const { data } = await api.get('/auth/me');
      set({ user: data });
      hydrateLanguageFromUser(data);
    } catch (err) {
      // Only a definitive answer ends the session: 401 (expired, revoked or
      // deleted account — the http interceptor has already tried a refresh)
      // or a deactivated account. A network error or 5xx keeps the user
      // signed in so ProtectedRoute can offer a retry.
      const status = err?.response?.status;
      const code = err?.response?.data?.error_code;
      if (status === 401 || (status === 403 && code === 'ACCOUNT_DEACTIVATED')) {
        set({ user: null, token: null });
        localStorage.removeItem('nexus_token');
        localStorage.removeItem('nexus_refresh');
      } else {
        set({ userLoadError: errorDetail(err) || err?.message || 'unknown' });
      }
    }
  },
}));

export default useAuthStore;
