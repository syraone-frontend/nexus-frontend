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
