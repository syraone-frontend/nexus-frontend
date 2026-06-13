import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock the api module before importing the store
vi.mock('../lib/http', () => ({
  default: {
    post: vi.fn(),
    get: vi.fn(),
  },
}));

// Stub window.location.href assignment (logout redirects)
const originalLocation = window.location;
beforeEach(() => {
  delete window.location;
  window.location = { ...originalLocation, href: '' };
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => {
  window.location = originalLocation;
});

describe('authStore', () => {
  it('hydrates token from localStorage on init', async () => {
    localStorage.setItem('nexus_token', 'seed-token');
    vi.resetModules();
    const { default: useAuthStore } = await import('./authStore.js');
    expect(useAuthStore.getState().token).toBe('seed-token');
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('login sets token + user on success', async () => {
    vi.resetModules();
    const { default: api } = await import('../lib/http');
    const { default: useAuthStore } = await import('./authStore.js');

    api.post.mockResolvedValueOnce({ data: { access_token: 'tok-abc' } });
    api.get.mockResolvedValueOnce({ data: { id: 1, email: 'a@b.c', role: 'admin' } });

    await useAuthStore.getState().login('a@b.c', 'pw');

    const state = useAuthStore.getState();
    expect(state.token).toBe('tok-abc');
    expect(state.user?.email).toBe('a@b.c');
    expect(state.isLoading).toBe(false);
    expect(state.error).toBeNull();
    expect(localStorage.getItem('nexus_token')).toBe('tok-abc');
  });

  it('login surfaces error on failure and rethrows', async () => {
    vi.resetModules();
    const { default: api } = await import('../lib/http');
    const { default: useAuthStore } = await import('./authStore.js');

    api.post.mockRejectedValueOnce({ response: { data: { detail: 'Bad creds' } } });

    await expect(
      useAuthStore.getState().login('a@b.c', 'wrong')
    ).rejects.toBeDefined();

    const state = useAuthStore.getState();
    expect(state.error).toBe('Bad creds');
    expect(state.isLoading).toBe(false);
    expect(state.token).toBeNull();
  });

  it('logout clears token, user, and storage', async () => {
    vi.resetModules();
    localStorage.setItem('nexus_token', 'tok');
    const { default: useAuthStore } = await import('./authStore.js');

    useAuthStore.setState({ user: { id: 1 }, token: 'tok' });
    useAuthStore.getState().logout();

    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(localStorage.getItem('nexus_token')).toBeNull();
    expect(window.location.href).toBe('/login');
  });

  it('fetchUser clears token when request fails', async () => {
    vi.resetModules();
    localStorage.setItem('nexus_token', 'bad-tok');
    const { default: api } = await import('../lib/http');
    const { default: useAuthStore } = await import('./authStore.js');

    api.get.mockRejectedValueOnce(new Error('401'));

    await useAuthStore.getState().fetchUser();

    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(localStorage.getItem('nexus_token')).toBeNull();
  });

  it('login also stores the refresh token', async () => {
    vi.resetModules();
    const { default: api } = await import('../lib/http');
    const { default: useAuthStore } = await import('./authStore.js');

    api.post.mockResolvedValueOnce({ data: { access_token: 'tok-abc', refresh_token: 'ref-xyz' } });
    api.get.mockResolvedValueOnce({ data: { id: 1, email: 'a@b.c', role: 'admin' } });

    await useAuthStore.getState().login('a@b.c', 'pw');

    expect(localStorage.getItem('nexus_refresh')).toBe('ref-xyz');
  });

  it('logout revokes the session server-side and clears the refresh token', async () => {
    vi.resetModules();
    localStorage.setItem('nexus_token', 'tok');
    localStorage.setItem('nexus_refresh', 'ref');
    const { default: api } = await import('../lib/http');
    const { default: useAuthStore } = await import('./authStore.js');

    useAuthStore.getState().logout();

    expect(api.post).toHaveBeenCalledWith('/auth/logout');
    expect(localStorage.getItem('nexus_token')).toBeNull();
    expect(localStorage.getItem('nexus_refresh')).toBeNull();
  });
});
