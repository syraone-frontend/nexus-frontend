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

  // ── Dev backend auth rules (API changes #2, #3, #5) ────────────────────────
  // Helpers: an adapter that answers by Authorization header, and a 401/403
  // carrying an error_code the way the dev backend sends it.
  const respond = (config, status, data) => {
    const response = { data, status, statusText: '', headers: {}, config, request: {} };
    if (status >= 200 && status < 300) return Promise.resolve(response);
    return Promise.reject(Object.assign(new Error(`status ${status}`), {
      config, response, isAxiosError: true,
    }));
  };
  const authOf = (config) => config.headers.Authorization || config.headers.get?.('Authorization');

  it('refreshes on 401 SESSION_EXPIRED', async () => {
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    const postSpy = vi.spyOn(axios, 'post')
      .mockResolvedValue({ data: { access_token: 'new', refresh_token: 'r2' } });
    api.defaults.adapter = (config) => (authOf(config) === 'Bearer new'
      ? respond(config, 200, { ok: true })
      : respond(config, 401, { detail: 'expired', error_code: 'SESSION_EXPIRED' }));

    await expect(api.get('/protected')).resolves.toMatchObject({ data: { ok: true } });
    expect(postSpy).toHaveBeenCalledTimes(1);
  });

  it('signs out without refreshing on 401 UNAUTHORIZED (revoked token)', async () => {
    window.history.pushState({}, '', '/login');
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    const postSpy = vi.spyOn(axios, 'post');
    api.defaults.adapter = (config) =>
      respond(config, 401, { detail: "You've been signed out.", error_code: 'UNAUTHORIZED' });

    await expect(api.get('/protected')).rejects.toBeTruthy();
    expect(postSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem('nexus_token')).toBeNull();
    expect(localStorage.getItem('nexus_refresh')).toBeNull();
  });

  it('signs out without refreshing on 401 ACCOUNT_UNAVAILABLE', async () => {
    window.history.pushState({}, '', '/login');
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    const postSpy = vi.spyOn(axios, 'post');
    api.defaults.adapter = (config) =>
      respond(config, 401, { detail: 'gone', error_code: 'ACCOUNT_UNAVAILABLE' });

    await expect(api.get('/protected')).rejects.toBeTruthy();
    expect(postSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem('nexus_token')).toBeNull();
  });

  it('replays with a newer stored token instead of signing out (password change / other tab)', async () => {
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    const postSpy = vi.spyOn(axios, 'post');
    api.defaults.adapter = (config) => {
      if (authOf(config) === 'Bearer newer') return respond(config, 200, { ok: true });
      // While the old-token request was in flight, something stored a new pair.
      localStorage.setItem('nexus_token', 'newer');
      localStorage.setItem('nexus_refresh', 'r-newer');
      return respond(config, 401, { detail: 'signed out', error_code: 'UNAUTHORIZED' });
    };

    await expect(api.get('/protected')).resolves.toMatchObject({ data: { ok: true } });
    expect(postSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem('nexus_token')).toBe('newer');
  });

  it('shares one refresh between concurrent 401s in the same tab', async () => {
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    const postSpy = vi.spyOn(axios, 'post').mockImplementation(
      () => new Promise((resolve) => setTimeout(
        () => resolve({ data: { access_token: 'new', refresh_token: 'r2' } }), 10)),
    );
    api.defaults.adapter = (config) => (authOf(config) === 'Bearer new'
      ? respond(config, 200, { ok: true })
      : respond(config, 401, { error_code: 'SESSION_EXPIRED' }));

    await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
    expect(postSpy).toHaveBeenCalledTimes(1);
  });

  it('runs the refresh inside a cross-tab Web Lock when available', async () => {
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const lockNames = [];
    vi.stubGlobal('navigator', {
      ...navigator,
      locks: { request: (name, fn) => { lockNames.push(name); return fn(); } },
    });
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    vi.spyOn(axios, 'post').mockResolvedValue({ data: { access_token: 'new', refresh_token: 'r2' } });
    api.defaults.adapter = (config) => (authOf(config) === 'Bearer new'
      ? respond(config, 200, { ok: true })
      : respond(config, 401, { error_code: 'SESSION_EXPIRED' }));

    await api.get('/protected');
    expect(lockNames).toEqual(['nexus-refresh']);
    vi.unstubAllGlobals();
  });

  it('skips the refresh when another tab rotated the token while we waited for the lock', async () => {
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    vi.stubGlobal('navigator', {
      ...navigator,
      locks: {
        request: (_name, fn) => {
          // The other tab held the lock, refreshed, and stored its new pair.
          localStorage.setItem('nexus_token', 'from-other-tab');
          localStorage.setItem('nexus_refresh', 'r-other');
          return fn();
        },
      },
    });
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    const postSpy = vi.spyOn(axios, 'post');
    api.defaults.adapter = (config) => (authOf(config) === 'Bearer from-other-tab'
      ? respond(config, 200, { ok: true })
      : respond(config, 401, { error_code: 'SESSION_EXPIRED' }));

    await expect(api.get('/protected')).resolves.toMatchObject({ data: { ok: true } });
    expect(postSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('keeps tokens another tab stored when our refresh fails', async () => {
    window.history.pushState({}, '', '/login');
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    vi.spyOn(axios, 'post').mockImplementation(async () => {
      // Our r1 lost the race: another tab used it first and stored a new pair.
      localStorage.setItem('nexus_token', 'from-other-tab');
      localStorage.setItem('nexus_refresh', 'r-other');
      throw Object.assign(new Error('401'), {
        response: { status: 401, data: { error_code: 'UNAUTHORIZED' } },
      });
    });
    api.defaults.adapter = (config) =>
      respond(config, 401, { error_code: 'SESSION_EXPIRED' });

    await expect(api.get('/protected')).rejects.toBeTruthy();
    expect(localStorage.getItem('nexus_token')).toBe('from-other-tab');
    expect(localStorage.getItem('nexus_refresh')).toBe('r-other');
  });

  it('does not sign out when the refresh fails with a network error', async () => {
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    vi.spyOn(axios, 'post').mockRejectedValue(
      Object.assign(new Error('Network Error'), { request: {}, code: 'ERR_NETWORK' }),
    );
    api.defaults.adapter = (config) =>
      respond(config, 401, { error_code: 'SESSION_EXPIRED' });

    await expect(api.get('/protected')).rejects.toBeTruthy();
    expect(localStorage.getItem('nexus_token')).toBe('old');
    expect(localStorage.getItem('nexus_refresh')).toBe('r1');
  });

  it('clears the session on 403 ACCOUNT_DEACTIVATED without retrying', async () => {
    window.history.pushState({}, '', '/login');
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    const postSpy = vi.spyOn(axios, 'post');
    let calls = 0;
    api.defaults.adapter = (config) => {
      calls += 1;
      return respond(config, 403, { detail: 'deactivated', error_code: 'ACCOUNT_DEACTIVATED' });
    };

    await expect(api.get('/protected')).rejects.toBeTruthy();
    expect(calls).toBe(1);
    expect(postSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem('nexus_token')).toBeNull();
    expect(localStorage.getItem('nexus_refresh')).toBeNull();
  });

  it('treats 409 ACCOUNT_DEACTIVATED (target candidate) as a form error, not a sign-out', async () => {
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const { default: api } = await import('./http.js');
    api.defaults.adapter = (config) =>
      respond(config, 409, { detail: 'candidate deactivated', error_code: 'ACCOUNT_DEACTIVATED' });

    await expect(api.post('/sessions/assign', {})).rejects.toBeTruthy();
    expect(localStorage.getItem('nexus_token')).toBe('old');
  });

  it('routes a 403 ACCOUNT_DEACTIVATED from /auth/refresh to sign-out', async () => {
    window.history.pushState({}, '', '/login');
    localStorage.setItem('nexus_token', 'old');
    localStorage.setItem('nexus_refresh', 'r1');
    const axios = (await import('axios')).default;
    const { default: api } = await import('./http.js');
    vi.spyOn(axios, 'post').mockRejectedValue(Object.assign(new Error('403'), {
      response: { status: 403, data: { error_code: 'ACCOUNT_DEACTIVATED' } },
    }));
    api.defaults.adapter = (config) =>
      respond(config, 401, { error_code: 'SESSION_EXPIRED' });

    await expect(api.get('/protected')).rejects.toBeTruthy();
    expect(localStorage.getItem('nexus_token')).toBeNull();
    expect(localStorage.getItem('nexus_refresh')).toBeNull();
  });

  it('builds the login redirect with a reason', async () => {
    const { loginRedirectPath } = await import('./http.js');
    expect(loginRedirectPath()).toBe('/login');
    expect(loginRedirectPath('deactivated')).toBe('/login?reason=deactivated');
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
});
