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

  it.each([
    ['INVALID_CREDENTIALS', 401, 'auth:errors.invalidCredentials'],
    ['ACCOUNT_DEACTIVATED', 403, 'errors:ACCOUNT_DEACTIVATED'],
  ])('login translates %s instead of showing the English detail', async (code, status, key) => {
    vi.resetModules();
    const { default: api } = await import('../lib/http');
    const { default: i18n } = await import('../i18n/index.js');
    const { default: useAuthStore } = await import('./authStore.js');
    await i18n.changeLanguage('ar');

    api.post.mockRejectedValueOnce({ response: { status, data: { error_code: code, detail: 'English text' } } });
    await expect(useAuthStore.getState().login('a@b.c', 'pw')).rejects.toBeDefined();

    const { error } = useAuthStore.getState();
    expect(error).not.toBe('English text');
    expect(error).toBe(i18n.t(key));
    expect(error).toMatch(/[\u0600-\u06FF]/);
    await i18n.changeLanguage('en');
  });

  it('login maps the edge proxy HTML 429 to the rate-limit message', async () => {
    vi.resetModules();
    const { default: api } = await import('../lib/http');
    const { default: i18n } = await import('../i18n/index.js');
    const { default: useAuthStore } = await import('./authStore.js');
    await i18n.changeLanguage('en');
    api.post.mockRejectedValueOnce({ message: 'Request failed with status code 429', response: { status: 429, data: '<html>429</html>' } });
    await expect(useAuthStore.getState().login('a@b.c', 'pw')).rejects.toBeDefined();
    expect(useAuthStore.getState().error).toBe(i18n.t('errors:RATE_LIMITED'));
  });

  it('logout clears token, user, and storage', async () => {
    vi.resetModules();
    localStorage.setItem('nexus_token', 'tok');
    const { default: useAuthStore } = await import('./authStore.js');

    useAuthStore.setState({ user: { id: 1 }, token: 'tok' });
    await useAuthStore.getState().logout();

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

    api.get.mockRejectedValueOnce({ response: { status: 401 } });

    await useAuthStore.getState().fetchUser();

    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(localStorage.getItem('nexus_token')).toBeNull();
  });

  // F-07: a network blip or 5xx on /auth/me used to sign the user out.
  it.each([
    ['a network error', { request: {}, message: 'Network Error' }],
    ['a 500', { response: { status: 500 } }],
    ['a 403 that is not a deactivated account', { response: { status: 403, data: { error_code: 'FORBIDDEN' } } }],
  ])('fetchUser keeps the session on %s and records the error', async (_, err) => {
    vi.resetModules();
    localStorage.setItem('nexus_token', 'tok');
    const { default: api } = await import('../lib/http');
    const { default: useAuthStore } = await import('./authStore.js');

    api.get.mockRejectedValueOnce(err);
    await useAuthStore.getState().fetchUser();

    const state = useAuthStore.getState();
    expect(state.token).toBe('tok');
    expect(localStorage.getItem('nexus_token')).toBe('tok');
    expect(state.userLoadError).toBeTruthy();
  });

  it('fetchUser signs out a deactivated account (403 ACCOUNT_DEACTIVATED)', async () => {
    vi.resetModules();
    localStorage.setItem('nexus_token', 'tok');
    const { default: api } = await import('../lib/http');
    const { default: useAuthStore } = await import('./authStore.js');

    api.get.mockRejectedValueOnce({ response: { status: 403, data: { error_code: 'ACCOUNT_DEACTIVATED' } } });
    await useAuthStore.getState().fetchUser();

    expect(useAuthStore.getState().token).toBeNull();
    expect(localStorage.getItem('nexus_token')).toBeNull();
  });

  it('fetchUser clears a previous load error once it succeeds', async () => {
    vi.resetModules();
    localStorage.setItem('nexus_token', 'tok');
    const { default: api } = await import('../lib/http');
    const { default: useAuthStore } = await import('./authStore.js');

    api.get.mockRejectedValueOnce({ request: {}, message: 'Network Error' });
    await useAuthStore.getState().fetchUser();
    api.get.mockResolvedValueOnce({ data: { id: 1, role: 'admin' } });
    await useAuthStore.getState().fetchUser();

    expect(useAuthStore.getState().userLoadError).toBeNull();
    expect(useAuthStore.getState().user).toEqual({ id: 1, role: 'admin' });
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

    api.post.mockResolvedValueOnce({ data: {} });
    await useAuthStore.getState().logout();

    // F-05: the token is read before storage is cleared, and sent explicitly —
    // the request interceptor runs after the synchronous cleanup.
    expect(api.post).toHaveBeenCalledWith('/auth/logout', null, {
      headers: { Authorization: 'Bearer tok' },
    });
    expect(localStorage.getItem('nexus_token')).toBeNull();
    expect(localStorage.getItem('nexus_refresh')).toBeNull();
  });

  it('logout still signs out locally when the revoke call returns 401', async () => {
    vi.resetModules();
    localStorage.setItem('nexus_token', 'expired');
    const { default: api } = await import('../lib/http');
    const { default: useAuthStore } = await import('./authStore.js');

    api.post.mockRejectedValueOnce({ response: { status: 401 } });
    await useAuthStore.getState().logout();

    expect(localStorage.getItem('nexus_token')).toBeNull();
    expect(useAuthStore.getState().token).toBeNull();
    expect(window.location.href).toBe('/login');
  });

  it('logout gives up on a hanging revoke call after 2 seconds', async () => {
    vi.resetModules();
    vi.useFakeTimers();
    try {
      localStorage.setItem('nexus_token', 'tok');
      const { default: api } = await import('../lib/http');
      const { default: useAuthStore } = await import('./authStore.js');

      api.post.mockReturnValueOnce(new Promise(() => {}));
      const done = useAuthStore.getState().logout();
      expect(window.location.href).toBe('');

      await vi.advanceTimersByTimeAsync(2000);
      await done;
      expect(localStorage.getItem('nexus_token')).toBeNull();
      expect(window.location.href).toBe('/login');
    } finally {
      vi.useRealTimers();
    }
  });

  it('logout without a token skips the revoke call', async () => {
    vi.resetModules();
    const { default: api } = await import('../lib/http');
    const { default: useAuthStore } = await import('./authStore.js');

    await useAuthStore.getState().logout();

    expect(api.post).not.toHaveBeenCalled();
    expect(window.location.href).toBe('/login');
  });
});
