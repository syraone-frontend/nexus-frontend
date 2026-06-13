import { create } from 'zustand';
import api from '../lib/http';
import i18n from '../i18n/index.js';
import { hydrateLanguageFromUser } from '../i18n/hydrate';

function formatAuthError(err) {
  if (!err) return i18n.t('auth:errors.loginFailed');
  if (err.code === 'ERR_NETWORK' || err.message === 'Network Error') {
    return i18n.t('auth:errors.networkError');
  }
  const status = err.response?.status;
  const detail = err.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => d?.msg || JSON.stringify(d)).join('; ');
  }
  if (typeof detail === 'string') return detail;
  if (detail && typeof detail === 'object') return detail.msg || JSON.stringify(detail);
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

  logout: () => {
    // Best-effort server-side revoke (bumps token_version, killing the refresh
    // token). Fire-and-forget so local cleanup never blocks on the network.
    Promise.resolve(api.post('/auth/logout')).catch(() => {});
    localStorage.removeItem('nexus_token');
    localStorage.removeItem('nexus_refresh');
    set({ user: null, token: null });
    window.location.href = '/login';
  },

  fetchUser: async () => {
    try {
      const { data } = await api.get('/auth/me');
      set({ user: data });
      hydrateLanguageFromUser(data);
    } catch {
      set({ user: null, token: null });
      localStorage.removeItem('nexus_token');
      localStorage.removeItem('nexus_refresh');
    }
  },
}));

export default useAuthStore;
