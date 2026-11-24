import { describe, it, expect, vi, beforeEach } from 'vitest';
import api from '@/lib/http';
import { listUsers, listAuthUsers, usersFromResponse, isCandidateUser, matchesUserQuery } from './users';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());

describe('usersFromResponse', () => {
  it('reads both the old array shape and the new paginated object', () => {
    expect(usersFromResponse([{ id: 'a' }])).toEqual([{ id: 'a' }]);
    expect(usersFromResponse({ users: [{ id: 'b' }], pages: 1 })).toEqual([{ id: 'b' }]);
    expect(usersFromResponse(null)).toEqual([]);
    expect(usersFromResponse({ detail: 'x' })).toEqual([]);
  });
});

describe('listUsers', () => {
  it('fetches every page and drops duplicates', async () => {
    api.get.mockImplementation((_url, cfg) => Promise.resolve({ data: cfg?.params?.page === 2
      ? { users: [{ id: '2' }, { id: '1' }], pages: 2 }
      : { users: [{ id: '1' }], pages: 2 } }));
    expect((await listUsers()).map((u) => u.id)).toEqual(['1', '2']);
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(api.get).toHaveBeenLastCalledWith('/admin/users', { params: { page: 2 } });
  });

  it('makes a single request for the old array response', async () => {
    api.get.mockResolvedValue({ data: [{ id: 'x' }] });
    expect(await listUsers()).toEqual([{ id: 'x' }]);
    expect(api.get).toHaveBeenCalledTimes(1);
  });
});

describe('listAuthUsers', () => {
  it('reads the /auth/users page object across pages at the max page size', async () => {
    api.get.mockImplementation((_url, cfg) => Promise.resolve({ data: cfg?.params?.page === 2
      ? { users: [{ id: 'b' }], total: 2, page: 2, limit: 500, pages: 2 }
      : { users: [{ id: 'a' }], total: 2, page: 1, limit: 500, pages: 2 } }));
    expect((await listAuthUsers()).map((u) => u.id)).toEqual(['a', 'b']);
    expect(api.get).toHaveBeenNthCalledWith(1, '/auth/users', { params: { limit: 500 } });
    expect(api.get).toHaveBeenNthCalledWith(2, '/auth/users', { params: { limit: 500, page: 2 } });
  });

  it('returns an empty list for an empty page', async () => {
    api.get.mockResolvedValue({ data: { users: [], total: 0, page: 1, limit: 500, pages: 0 } });
    expect(await listAuthUsers()).toEqual([]);
    expect(api.get).toHaveBeenCalledTimes(1);
  });
});

describe('helpers', () => {
  it('treats candidate and legacy user roles as candidates', () => {
    expect(isCandidateUser({ role: 'candidate' })).toBe(true);
    expect(isCandidateUser({ role: 'user' })).toBe(true);
    expect(isCandidateUser({ role: 'assessor' })).toBe(false);
  });

  it('matches name or email, any case, partial or full', () => {
    const u = { full_name: 'Nagham Essam', email: 'nagham@mail.com' };
    expect(matchesUserQuery(u, 'ESSAM')).toBe(true);
    expect(matchesUserQuery(u, 'nagham@mail.com')).toBe(true);
    expect(matchesUserQuery(u, '@mail')).toBe(true);
    expect(matchesUserQuery(u, '')).toBe(true);
    expect(matchesUserQuery(u, 'omar')).toBe(false);
    expect(matchesUserQuery({ email: null, full_name: null }, 'a')).toBe(false);
  });
});
