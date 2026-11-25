import { describe, it, expect } from 'vitest';
import { API_BASE_URL } from '@/lib/apiBase';

// BUG-54: an unmocked request in a test used to reach the prod API.
describe('API_BASE_URL under vitest', () => {
  it('never points at a real *.syra.global host', () => {
    expect(new URL(API_BASE_URL).hostname).not.toMatch(/(^|\.)syra\.global$/);
  });
});
