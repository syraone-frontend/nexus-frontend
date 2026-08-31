import { describe, it, expect } from 'vitest';
import { fieldErrors } from '@/lib/http';

// NEXUS-36: the backend returns per-field validation detail; the UI must be able
// to attach each message to the field it belongs to instead of flattening it
// into one generic banner.
describe('fieldErrors', () => {
  it('maps a FastAPI 422 body detail entry to its field name', () => {
    const err = {
      response: {
        status: 422,
        data: {
          detail: [
            {
              type: 'value_error',
              loc: ['body', 'password'],
              msg: 'Value error, Password must be at least 8 characters',
              input: '123',
            },
          ],
          error_code: 'VALIDATION_ERROR',
          message: 'password: Value error, Password must be at least 8 characters',
        },
      },
    };
    expect(fieldErrors(err)).toEqual({
      password: 'Password must be at least 8 characters',
    });
  });

  it('collects several field errors at once', () => {
    const err = {
      response: {
        data: {
          detail: [
            { loc: ['body', 'email'], msg: 'value is not a valid email address' },
            { loc: ['body', 'password'], msg: 'Value error, Password must be at least 8 characters' },
          ],
        },
      },
    };
    expect(fieldErrors(err)).toEqual({
      email: 'value is not a valid email address',
      password: 'Password must be at least 8 characters',
    });
  });

  it('ignores non-body locations and malformed entries', () => {
    const err = {
      response: {
        data: {
          detail: [
            { loc: ['query', 'limit'], msg: 'must be an integer' },
            { loc: ['body'], msg: 'no field name' },
            'a bare string',
          ],
        },
      },
    };
    expect(fieldErrors(err)).toEqual({});
  });

  it('returns an empty map when the error has no structured detail', () => {
    expect(fieldErrors({ response: { data: { error_code: 'CANDIDATE_LIMIT_REACHED' } } })).toEqual({});
    expect(fieldErrors({ message: 'boom' })).toEqual({});
    expect(fieldErrors(undefined)).toEqual({});
  });
});
