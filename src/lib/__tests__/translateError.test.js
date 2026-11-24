import { describe, it, expect, beforeAll } from 'vitest';
import i18n from '../../i18n/index.js';
import { translateError } from '../http.js';

const httpError = (status, data, headers = {}) => ({
  response: { status, data, headers },
  request: {},
});

describe('translateError (dev error envelope)', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('en');
  });

  it('translates by error_code, not by detail text', () => {
    const msg = translateError(httpError(409, { detail: 'Email already used', error_code: 'EMAIL_TAKEN' }));
    expect(msg).toBe(i18n.t('errors:EMAIL_TAKEN'));
    expect(msg).not.toBe('Email already used');
  });

  it('falls back to detail when the code has no translation', () => {
    const msg = translateError(httpError(400, { detail: 'Something specific', error_code: 'NOT_A_REAL_CODE' }));
    expect(msg).toBe('Something specific');
  });

  it('shows the one-line message for a 422 validation list', () => {
    const msg = translateError(httpError(422, {
      detail: [{ loc: ['body', 'email'], msg: 'value is not a valid email address', type: 'value_error' }],
      error_code: 'VALIDATION_ERROR',
      message: 'email: value is not a valid email address',
    }));
    expect(msg).toBe('email: value is not a valid email address');
  });

  it('passes top-level extras (used, limit) to the translation', () => {
    const msg = translateError(httpError(409, {
      detail: 'limit', error_code: 'CANDIDATE_LIMIT_REACHED', used: 5, limit: 5,
    }));
    expect(typeof msg).toBe('string');
    expect(msg).not.toMatch(/\{\{/);
  });

  it('reads a dict detail as text, never an object', () => {
    const msg = translateError(httpError(422, {
      detail: { error: 'invalid', message: 'No items for these dimensions' },
    }));
    expect(typeof msg).toBe('string');
  });

  it('appends the request id to 5xx messages', () => {
    const msg = translateError(httpError(500, {
      detail: 'boom', error_code: 'SERVER_ERROR', request_id: 'req-123',
    }));
    expect(msg).toContain('req-123');
  });

  it('reads the request id from the X-Request-ID header when the body has none', () => {
    const msg = translateError(httpError(503, '<html>bad gateway</html>', { 'x-request-id': 'hdr-9' }));
    expect(msg).toContain('hdr-9');
  });

  it('does not append a request id to 4xx messages', () => {
    const msg = translateError(httpError(404, {
      detail: 'x', error_code: 'NOT_FOUND', request_id: 'req-123',
    }));
    expect(msg).not.toContain('req-123');
  });

  it('uses the status text for an edge-proxy HTML error with no code', () => {
    const msg = translateError(httpError(429, '<html>Too Many Requests</html>'));
    expect(msg).toBe(i18n.t('errors:STATUS.429'));
  });

  it('reports network errors', () => {
    expect(translateError({ request: {}, message: 'Network Error' })).toBe(i18n.t('errors:NETWORK_ERROR'));
  });
});
