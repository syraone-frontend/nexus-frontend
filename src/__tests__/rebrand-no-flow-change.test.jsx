// Rebrand guard: the Syra rebrand changes colours and identity only.
// These snapshots pin every route, its role access and every nav item, so any
// flow change made during the rebrand fails this test.
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { ROUTE_ROLES, STAFF } from '../routes/routeAccess';
import { ADMIN_NAV, ADMIN_BOTTOM, ROLE_NAV } from '../components/layout/navConfig';

const HERE = dirname(fileURLToPath(import.meta.url));
const strip = (items) => JSON.parse(JSON.stringify(items, (k, v) => (typeof v === 'function' || (v && v.$$typeof) ? undefined : v)));

describe('rebrand: no flow change', () => {
  it('route paths in AppRoutes are unchanged', () => {
    const src = readFileSync(resolve(HERE, '../routes/AppRoutes.jsx'), 'utf8');
    const paths = [...src.matchAll(/path=["'{`]+([^"'`}]+)/g)].map((m) => m[1]);
    expect(paths).toMatchSnapshot();
  });
  it('route access is unchanged', () => {
    expect({ STAFF, ROUTE_ROLES }).toMatchSnapshot();
  });
  it('nav items are unchanged', () => {
    expect(strip({ ADMIN_NAV, ADMIN_BOTTOM, ROLE_NAV })).toMatchSnapshot();
  });
});
