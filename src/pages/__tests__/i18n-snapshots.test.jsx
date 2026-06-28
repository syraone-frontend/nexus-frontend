/**
 * Arabic snapshot tests for hotspot pages.
 *
 * Goal: catch direction-dependent layout regressions (e.g. an unflipped
 * margin-left, a hardcoded English string, an arrow icon pointing the
 * wrong way) by snapshotting each hotspot page rendered with i18n in
 * Arabic mode + `dir="rtl"` on <html>.
 *
 * Pages that can't render in isolation (deep providers, complex routing)
 * fall back to the weaker "contains Arabic copy" assertion via the
 * ARABIC_LETTER_RE heuristic — still catches the "page renders only
 * English" failure mode, just not subtle layout shifts.
 */

import { render } from '@testing-library/react';
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n';

// Heuristic: any character in the Arabic Unicode block.
const ARABIC_LETTER_RE = /[؀-ۿ]/;

// ── Mocks: keep pages from blowing up on bare render ──────────────────

// http client — every method resolves to empty data
vi.mock('@/lib/http', () => {
  const empty = () => Promise.resolve({ data: {} });
  const api = {
    get: vi.fn(empty),
    post: vi.fn(empty),
    patch: vi.fn(empty),
    put: vi.fn(empty),
    delete: vi.fn(empty),
  };
  return {
    default: api,
    API_ROOT_URL: 'http://localhost:8000',
    translateError: vi.fn((err) => err?.message || 'error'),
  };
});

// Spline 3D robot — can't mount in jsdom and is irrelevant to RTL layout
vi.mock('@/components/ui/spline-scene', () => ({
  SplineScene: () => null,
}));

// useAuth — return a fully-populated admin user so role-gated UI renders
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: {
      id: 'test-user',
      email: 'test@nexus.com',
      full_name: 'Test User',
      role: 'admin',
      preferred_language: 'ar',
    },
    token: 'test-token',
    isLoading: false,
    error: null,
    login: vi.fn(),
    logout: vi.fn(),
    isAuthenticated: true,
  }),
}));

// useScrollReveal — used by Dashboard; returns a no-op ref
vi.mock('@/hooks/useScrollReveal', () => ({
  useScrollReveal: () => ({ current: null }),
}));

// fetch — Settings.jsx falls back to a raw fetch on /health
if (typeof globalThis.fetch !== 'function' || !vi.isMockFunction(globalThis.fetch)) {
  globalThis.fetch = vi.fn(() =>
    Promise.resolve({ ok: true, json: () => Promise.resolve({}) })
  );
}

// IntersectionObserver — Dashboard uses ScrollReveal which expects it.
// jsdom doesn't ship one; a minimal stub is enough for the snapshot.
if (typeof globalThis.IntersectionObserver === 'undefined') {
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() { return []; }
  };
}

// ResizeObserver — recharts (and some shadcn primitives) need it.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// ── Page imports (after mocks) ────────────────────────────────────────

import Login from '../Login/Login.jsx';
import ConsentScreen from '../Assessment/ConsentScreen.jsx';
import HelpCenter from '../Help/HelpCenter.jsx';
import Settings from '../Settings/Settings.jsx';
import ReportList from '../Reports/ReportList.jsx';
import UserManagement from '../Admin/UserManagement/UserManagement.jsx';

// Dashboard.jsx pulls in recharts + many subcomponents; importing it
// inside the test factory keeps the mock setup above from racing the
// import. Static import is fine here since Vitest hoists vi.mock calls.
import Dashboard from '../Dashboard/Dashboard.jsx';

// ── Targets ───────────────────────────────────────────────────────────

const TARGETS = [
  ['Login', () => <Login />],
  ['Dashboard', () => <Dashboard />],
  ['ConsentScreen-default', () => <ConsentScreen useCase="default" />],
  ['HelpCenter', () => <HelpCenter />],
  ['Settings', () => <Settings />],
  ['ReportList', () => <ReportList />],
  ['UserManagement', () => <UserManagement />],
];

// ── Tests ─────────────────────────────────────────────────────────────

describe('Arabic snapshots — hotspot pages render in RTL', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('ar');
    // Freeze Date so pages that render the current time (e.g. Login)
    // produce stable snapshots.
    vi.useFakeTimers({
      shouldAdvanceTime: false,
      now: new Date('2026-04-30T12:00:00.000Z'),
    });
  });

  beforeEach(() => {
    document.documentElement.dir = 'rtl';
    document.documentElement.lang = 'ar';
  });

  for (const [name, factory] of TARGETS) {
    it(`${name} renders in Arabic`, () => {
      let container;
      try {
        ({ container } = render(<MemoryRouter>{factory()}</MemoryRouter>));
      } catch (err) {
        // If the page can't render in isolation, fail loudly — the maintainer
        // can then move it to the SKIP list below with a one-line reason.
        throw new Error(`Failed to render ${name}: ${err.message}`);
      }

      // Sanity check: at least some Arabic copy made it into the DOM.
      // Catches the "page rendered but never picked up the language change"
      // failure mode, which a snapshot alone would silently lock in.
      expect(container.textContent).toMatch(ARABIC_LETTER_RE);

      // Snapshot: future direction-dependent layout regressions diff here.
      expect(container).toMatchSnapshot();
    });
  }
});
