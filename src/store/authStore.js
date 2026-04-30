import { create } from 'zustand';
import api from '../lib/http';
import { hydrateLanguageFromUser } from '../i18n/hydrate';

function formatAuthError(err) {
  if (!err) return 'Login failed';
  if (err.code === 'ERR_NETWORK' || err.message === 'Network Error') {
    return 'Cannot reach the server. Is the backend running?';
  }
  const status = err.response?.status;
  const detail = err.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => d?.msg || JSON.stringify(d)).join('; ');
  }
  if (typeof detail === 'string') return detail;
  if (detail && typeof detail === 'object') return detail.msg || JSON.stringify(detail);
  if (status === 401) return 'Invalid email or password';
  if (status === 403) return 'Account is not permitted to sign in';
  if (status === 404) return 'Login endpoint not found';
  if (status >= 500) return 'Server error. Try again in a moment.';
  return err.message || 'Login failed';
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
        throw new Error('Server did not return a token');
      }
      localStorage.setItem('nexus_token', data.access_token);
      set({ token: data.access_token });
      try {
        const userResp = await api.get('/auth/me');
        set({ user: userResp.data, isLoading: false });
        hydrateLanguageFromUser(userResp.data);
      } catch (meErr) {
        localStorage.removeItem('nexus_token');
        set({ token: null, user: null, isLoading: false, error: formatAuthError(meErr) });
        throw meErr;
      }
    } catch (err) {
      set({ error: formatAuthError(err), isLoading: false });
      throw err;
    }
  },

  logout: () => {
    localStorage.removeItem('nexus_token');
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
    }
  },
}));

export default useAuthStore;
