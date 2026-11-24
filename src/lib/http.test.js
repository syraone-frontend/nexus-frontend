import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('api client', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
    // axios is a shared dep that resetModules doesn't re-instantiate, so spies
    // on axios.post would otherwise leak (calls + impl) across tests.
    vi.restoreAllMocks();
  });

  it('uses VITE_API_URL when provided', async () => {
    vi.stubEnv('VITE_API_URL', 'https://prod.example.com/api/v1');
    const { default: api } = await import('./http.js');
    expect(api.defaults.baseURL).toBe('https://prod.example.com/api/v1');
    vi.unstubAllEnvs();
  });

  it('trims surrounding whitespace from VITE_API_URL', async () => {
    vi.stubEnv('VITE_API_URL', 'https://prod.example.com/api/v1\n');
    const { default: api } = await import('./http.js');
    expect(api.defaults.baseURL).toBe('https://prod.example.com/api/v1');
    vi.unstubAllEnvs();
  });

  it('falls back to the Nexus backend when env is missing', async () => {
    vi.stubEnv('VITE_API_URL', '');
    const { default: api } = await import('./http.js');
    expect(api.defaults.baseURL).toBe('https://nexus.syra.global/api/v1');
    vi.unstubAllEnvs();
  });

  it('attaches Bearer token from localStorage to outgoing requests', async () => {
    localStorage.setItem('nexus_token', 'my-jwt');
    const { default: api } = await import('./http.js');

    // Simulate a request config flowing through the interceptor
    const handler = api.interceptors.request.handlers.find((h) => h && h.fulfilled);
    expect(handler).toBeDefined();
    const config = handler.fulfilled({ headers: {} });
    expect(config.headers.Authorization).toBe('Bearer my-jwt');
  });

  it('does not attach Authorization header when no token', async () => {
    const { default: api } = await import('./http.js');
    const handler = api.interceptors.request.handlers.find((h) => h && h.fulfilled);
    const config = handler.fulfilled({ headers: {} });
    expect(config.headers.Authorization).toBeUndefined();
  });

  it('refreshes the access token on 401 and retries the original request', async () => {
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');

    // The refresh call (bare axios.post) returns a rotated token pair.
    const postSpy = vi
      .spyOn(axios, 'post')
      .mockResolvedValue({ data: { access_token: 'new', refresh_token: 'r2' } });

    // Mock adapter: reject the old token with 401, accept the new one.
    // A custom adapter must enforce validateStatus itself (reject on non-2xx).
    const settle = (config, status, data) => {
      const response = { data, status, statusText: '', headers: {}, config, request: {} };
      if (status >= 200 && status < 300) return Promise.resolve(response);
      return Promise.reject(Object.assign(new Error(`status ${status}`), {
        config, response, isAxiosError: true,
      }));
    };
    api.defaults.adapter = (config) => {
      const auth = config.headers.Authorization || config.headers.get?.('Authorization');
      return auth === 'Bearer new'
        ? settle(config, 200, { ok: true })
        : settle(config, 401, { detail: 'expired' });
    };

    const res = await api.get('/protected');
    expect(res.data).toEqual({ ok: true });
    expect(postSpy).toHaveBeenCalledWith(
      expect.stringContaining('/auth/refresh'),
      { refresh_token: 'r1' },
      expect.objectContaining({ timeout: 15000 }),
    );
    expect(localStorage.getItem('nexus_token')).toBe('new');
    expect(localStorage.getItem('nexus_refresh')).toBe('r2');
  });

  it('clears both tokens when the refresh attempt fails', async () => {
    window.history.pushState({}, '', '/login'); // skip the redirect branch in jsdom
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'bad');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');

    vi.spyOn(axios, 'post').mockRejectedValue(
      Object.assign(new Error('401'), { response: { status: 401 } }),
    );
    api.defaults.adapter = (config) =>
      Promise.reject(Object.assign(new Error('status 401'), {
        config,
        response: { data: { detail: 'expired' }, status: 401, statusText: '', headers: {}, config, request: {} },
        isAxiosError: true,
      }));

    await expect(api.get('/protected')).rejects.toBeTruthy();
    expect(localStorage.getItem('nexus_token')).toBeNull();
    expect(localStorage.getItem('nexus_refresh')).toBeNull();
  });

  it('does not attempt refresh when there is no refresh token', async () => {
    window.history.pushState({}, '', '/login');
    localStorage.setItem('nexus_token', 'old'); // no nexus_refresh
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    const postSpy = vi.spyOn(axios, 'post');
    api.defaults.adapter = (config) =>
      Promise.reject(Object.assign(new Error('status 401'), {
        config,
        response: { data: {}, status: 401, statusText: '', headers: {}, config, request: {} },
        isAxiosError: true,
      }));
    await expect(api.get('/protected')).rejects.toBeTruthy();
    expect(postSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem('nexus_token')).toBeNull();
  });
  // Shared helpers for the single-use refresh tests below.
  const reject = (config, status, data = {}) => Promise.reject(Object.assign(new Error(`status ${status}`), {
    config,
    response: { data, status, statusText: '', headers: {}, config, request: {} },
    isAxiosError: true,
  }));
  const ok = (config, data) => Promise.resolve({ data, status: 200, statusText: '', headers: {}, config, request: {} });
  const authOf = (config) => config.headers.Authorization || config.headers.get?.('Authorization');

  // Serialising fake of the Web Locks API (jsdom has none)
  function fakeLocks() {
    let tail = Promise.resolve();
    const locks = {
      request: vi.fn((_name, cb) => {
        const run = tail.then(() => cb());
        tail = run.catch(() => {});
        return run;
      }),
    };
    Object.defineProperty(navigator, 'locks', { value: locks, configurable: true });
    return locks;
  }
  const dropLocks = () => { delete navigator.locks; };

  it('sends one /auth/refresh for parallel 401s and holds the cross-tab lock', async () => {
    const locks = fakeLocks();
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    const postSpy = vi.spyOn(axios, 'post')
      .mockResolvedValue({ data: { access_token: 'new', refresh_token: 'r2' } });
    api.defaults.adapter = (config) => (authOf(config) === 'Bearer new'
      ? ok(config, { url: config.url }) : reject(config, 401, { error_code: 'SESSION_EXPIRED' }));

    const results = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
    expect(results.map((r) => r.data.url)).toEqual(['/a', '/b', '/c']);
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(locks.request).toHaveBeenCalledWith('nexus-refresh', expect.any(Function));
    expect(localStorage.getItem('nexus_refresh')).toBe('r2');
    dropLocks();
  });

  it('reuses a token another tab stored instead of spending the refresh token again', async () => {
    fakeLocks();
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    const postSpy = vi.spyOn(axios, 'post');
    api.defaults.adapter = (config) => {
      if (authOf(config) === 'Bearer from-other-tab') return ok(config, { ok: true });
      // Another tab rotates the pair while this request is in flight
      localStorage.setItem('nexus_token', 'from-other-tab');
      localStorage.setItem('nexus_refresh', 'r2');
      return reject(config, 401, { error_code: 'SESSION_EXPIRED' });
    };

    const res = await api.get('/protected');
    expect(res.data).toEqual({ ok: true });
    expect(postSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem('nexus_refresh')).toBe('r2');
    dropLocks();
  });

  it('does not wipe tokens another tab stored after this refresh failed', async () => {
    window.history.pushState({}, '', '/login');
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    vi.spyOn(axios, 'post').mockImplementation(() => {
      // Another tab won the race and stored the rotated pair
      localStorage.setItem('nexus_token', 'other');
      localStorage.setItem('nexus_refresh', 'r2');
      return Promise.reject(Object.assign(new Error('401'), { request: {}, response: { status: 401, data: { error_code: 'UNAUTHORIZED' } } }));
    });
    api.defaults.adapter = (config) => (authOf(config) === 'Bearer other'
      ? ok(config, { ok: true }) : reject(config, 401, { error_code: 'SESSION_EXPIRED' }));

    const res = await api.get('/protected');
    expect(res.data).toEqual({ ok: true });
    expect(localStorage.getItem('nexus_token')).toBe('other');
    expect(localStorage.getItem('nexus_refresh')).toBe('r2');
  });

  it('keeps the session when the refresh fails on a network error', async () => {
    window.history.pushState({}, '', '/login');
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    vi.spyOn(axios, 'post').mockRejectedValue(Object.assign(new Error('Network Error'), { request: {} }));
    api.defaults.adapter = (config) => reject(config, 401, { error_code: 'SESSION_EXPIRED' });

    await expect(api.get('/protected')).rejects.toBeTruthy();
    expect(localStorage.getItem('nexus_token')).toBe('old');
    expect(localStorage.getItem('nexus_refresh')).toBe('r1');
  });

  it('keeps the session when the refresh times out (it holds the cross-tab lock)', async () => {
    window.history.pushState({}, '', '/login');
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    vi.spyOn(axios, 'post').mockRejectedValue(Object.assign(new Error('timeout of 15000ms exceeded'), { code: 'ECONNABORTED', request: {} }));
    api.defaults.adapter = (config) => reject(config, 401, { error_code: 'SESSION_EXPIRED' });

    await expect(api.get('/protected')).rejects.toBeTruthy();
    expect(localStorage.getItem('nexus_token')).toBe('old');
    expect(localStorage.getItem('nexus_refresh')).toBe('r1');
  });

  it('signs a deactivated account out with a reason on 403 ACCOUNT_DEACTIVATED', async () => {
    window.history.pushState({}, '', '/dashboard');
    const originalLocation = window.location;
    delete window.location;
    window.location = { ...originalLocation, pathname: '/dashboard', href: '' };
    localStorage.setItem('nexus_token', 'tok');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    const postSpy = vi.spyOn(axios, 'post');
    api.defaults.adapter = (config) => reject(config, 403, { error_code: 'ACCOUNT_DEACTIVATED', detail: 'deactivated' });

    await expect(api.get('/protected')).rejects.toBeTruthy();
    expect(postSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem('nexus_token')).toBeNull();
    expect(window.location.href).toBe('/login?reason=deactivated');
    window.location = originalLocation;
  });

  it('leaves a 409 ACCOUNT_DEACTIVATED (assignment row error) alone', async () => {
    localStorage.setItem('nexus_token', 'tok');
    const { default: api } = await import('./http.js');
    api.defaults.adapter = (config) => reject(config, 409, { error_code: 'ACCOUNT_DEACTIVATED' });
    await expect(api.post('/sessions/assign', {})).rejects.toBeTruthy();
    expect(localStorage.getItem('nexus_token')).toBe('tok');
  });

  it('sends a deactivated account to login when the refresh itself returns 403', async () => {
    const originalLocation = window.location;
    delete window.location;
    window.location = { ...originalLocation, pathname: '/dashboard', href: '' };
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    vi.spyOn(axios, 'post').mockRejectedValue(Object.assign(new Error('403'), {
      request: {}, response: { status: 403, data: { error_code: 'ACCOUNT_DEACTIVATED' } },
    }));
    api.defaults.adapter = (config) => reject(config, 401, { error_code: 'SESSION_EXPIRED' });

    await expect(api.get('/protected')).rejects.toBeTruthy();
    expect(localStorage.getItem('nexus_refresh')).toBeNull();
    expect(window.location.href).toBe('/login?reason=deactivated');
    window.location = originalLocation;
  });

  it('storeTokens saves both tokens and ignores an empty body', async () => {
    const { storeTokens } = await import('./http.js');
    storeTokens(undefined);
    expect(localStorage.getItem('nexus_token')).toBeNull();
    storeTokens({ access_token: 'a', refresh_token: 'r' });
    expect(localStorage.getItem('nexus_token')).toBe('a');
    expect(localStorage.getItem('nexus_refresh')).toBe('r');
  });
});
