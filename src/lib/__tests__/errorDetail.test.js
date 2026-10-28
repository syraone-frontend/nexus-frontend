import { describe, it, expect } from 'vitest';
import { errorDetail } from '@/lib/errorDetail';

const withData = (data) => ({ response: { data } });

// F-04: pages render `err.response.data.detail` directly. FastAPI 422 puts an
// array of objects there, and rendering an object crashes the whole app, so
// errorDetail must always return a string or null.
describe('errorDetail', () => {
  it('returns a string detail as-is', () => {
    expect(errorDetail(withData({ detail: 'Bad' }))).toBe('Bad');
  });

  it('joins a FastAPI 422 detail array by msg', () => {
    expect(errorDetail(withData({ detail: [{ msg: 'a' }, { msg: 'b' }] }))).toBe('a; b');
  });

  it('keeps string entries and stringifies entries without msg', () => {
    expect(errorDetail(withData({ detail: ['x', { loc: [1] }] }))).toBe('x; {"loc":[1]}');
  });

  it('stringifies an object detail without msg', () => {
    expect(errorDetail(withData({ detail: { code: 'X' } }))).toBe('{"code":"X"}');
  });

  it('uses msg of an object detail', () => {
    expect(errorDetail(withData({ detail: { msg: 'm' } }))).toBe('m');
  });

  it('falls back to message when detail is null', () => {
    expect(errorDetail(withData({ detail: null, message: 'M' }))).toBe('M');
  });

  it('returns null for a non-JSON body such as an HTML 502 page', () => {
    expect(errorDetail(withData('<html>502</html>'))).toBeNull();
  });

  it('returns null for undefined', () => {
    expect(errorDetail(undefined)).toBeNull();
  });

  it('returns null for a blank detail', () => {
    expect(errorDetail(withData({ detail: '  ' }))).toBeNull();
  });
});
