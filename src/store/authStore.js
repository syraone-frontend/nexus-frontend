import { create } from 'zustand';
import api from '../services/api';

const useAuthStore = create((set) => ({
  user: null,
  token: localStorage.getItem('nexus_token'),
  isLoading: false,
  error: null,

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await api.post('/auth/login', { email, password });
      localStorage.setItem('nexus_token', data.access_token);
      set({ token: data.access_token, isLoading: false });
      // Fetch user info
      const userResp = await api.get('/auth/me');
      set({ user: userResp.data });
    } catch (err) {
      set({ error: err.response?.data?.detail || 'Login failed', isLoading: false });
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
    } catch {
      set({ user: null, token: null });
      localStorage.removeItem('nexus_token');
    }
  },
}));

export default useAuthStore;
