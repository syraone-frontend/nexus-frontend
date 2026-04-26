import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('api client', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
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

  it('falls back to localhost when env is missing', async () => {
    vi.stubEnv('VITE_API_URL', '');
    const { default: api } = await import('./http.js');
    expect(api.defaults.baseURL).toBe('http://localhost:8000/api/v1');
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
});
