import api from '@/lib/http';

// Safety stop if the backend ever reports a bogus page count
const MAX_PAGES = 50;

/** Users from one /admin/users response, old shape (array) or new (`{ users, pages }`). */
export function usersFromResponse(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.users)) return data.users;
  return [];
}

/**
 * Every user the caller may see, across all pages.
 *
 * /admin/users used to return a plain array; it now returns
 * `{ users, total, page, limit, pages }` (50 per page). Callers that did
 * `res.data.filter(...)` threw on the object and fell back to an empty list,
 * which showed "No candidate users found" while candidates existed.
 */
export async function listUsers() {
  const first = await api.get('/admin/users');
  const users = [...usersFromResponse(first.data)];
  const pages = Number(first.data?.pages) || 1;
  for (let page = 2; page <= Math.min(pages, MAX_PAGES); page += 1) {
    const res = await api.get('/admin/users', { params: { page } });
    users.push(...usersFromResponse(res.data));
  }
  // Pages can shift while we read them; keep each user once
  const seen = new Set();
  return users.filter((u) => u?.id && !seen.has(u.id) && seen.add(u.id));
}

/**
 * Every account from the admin-only /auth/users list, across all pages.
 * It returns `{ users, total, page, limit, pages }` (50 per page by default,
 * 500 max), so ask for the max to keep it to one request in practice.
 */
export async function listAuthUsers() {
  const params = { limit: 500 };
  const first = await api.get('/auth/users', { params });
  const users = [...usersFromResponse(first.data)];
  const pages = Number(first.data?.pages) || 1;
  for (let page = 2; page <= Math.min(pages, MAX_PAGES); page += 1) {
    const res = await api.get('/auth/users', { params: { ...params, page } });
    users.push(...usersFromResponse(res.data));
  }
  const seen = new Set();
  return users.filter((u) => u?.id && !seen.has(u.id) && seen.add(u.id));
}

/** Users who can take an assessment (`user` is the legacy candidate role). */
export const isCandidateUser = (u) => u?.role === 'candidate' || u?.role === 'user';

/** Case-insensitive match on full name or email; an empty query matches everyone. */
export function matchesUserQuery(u, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  return String(u?.full_name || '').toLowerCase().includes(q)
    || String(u?.email || '').toLowerCase().includes(q);
}
