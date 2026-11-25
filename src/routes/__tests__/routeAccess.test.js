import { describe, it, expect } from 'vitest';
import { ROUTE_ROLES, canAccess } from '@/routes/routeAccess';
import { ADMIN_NAV, ADMIN_BOTTOM, ROLE_NAV } from '@/components/layout/navConfig';

// F-01: every route inside the layout was open to any signed-in user; the role
// filter lived only in the sidebar. This map is what the router now enforces.

// Every protected `path=` in AppRoutes.jsx (public ones — /login,
// /unauthorized, /shared/:token, /, * — are deliberately absent).
const APP_ROUTE_PATHS = [
  '/assessment/:sessionId', '/reviewer/blueprints/:id',
  '/dashboard', '/assessments', '/admin/item-banks', '/admin/item-explorer', '/admin/forms',
  '/admin/sessions', '/admin/sessions/:sessionId', '/admin/session-forms/:id',
  '/admin/assessments', '/admin/assessment-agent', '/admin/governance', '/admin/scoring',
  '/admin/qc', '/admin/context-form', '/admin/blueprints', '/admin/blueprints/:id/history',
  '/admin/blueprints/:id/advanced', '/admin/blueprints/:id', '/reports',
  '/reports/:sessionId/:audience', '/admin/analytics', '/admin/domain6', '/admin/role-fit',
  '/admin/users', '/candidates', '/settings', '/profile', '/coach', '/admin/control-grid',
  '/admin/agent-intake', '/role-fit/:sessionId/:blueprintId', '/help', '/norms',
  '/notifications', '/onboarding', '/compare',
  '/cohort', '/share',
  '/share/:sessionId', '/admin/audit', '/admin/report-reviews',
];

const flatten = (items) => items.flatMap((i) => (i.children ? i.children : [i]));

describe('canAccess', () => {
  it('limits admin pages to admins', () => {
    expect(canAccess('candidate', '/admin/users')).toBe(false);
    expect(canAccess('admin', '/admin/users')).toBe(true);
  });

  it('treats a missing or legacy role as a candidate', () => {
    expect(canAccess(undefined, '/dashboard')).toBe(true);
    expect(canAccess(undefined, '/admin/sessions')).toBe(false);
    expect(canAccess('user', '/admin/sessions')).toBe(false);
    expect(canAccess('user', '/assessments')).toBe(true);
  });

  it('lets blueprint owners in and keeps managers out of sessions', () => {
    expect(canAccess('assessor', '/admin/blueprints/:id')).toBe(true);
    expect(canAccess('manager', '/admin/blueprints')).toBe(true);
    expect(canAccess('manager', '/admin/sessions')).toBe(false);
  });

  it('opens QC Review to admins and assessors only', () => {
    expect(canAccess('admin', '/admin/qc')).toBe(true);
    expect(canAccess('assessor', '/admin/qc')).toBe(true);
    for (const role of ['manager', 'governance', 'analytics', 'candidate', undefined]) {
      expect(canAccess(role, '/admin/qc'), String(role)).toBe(false);
    }
  });

  it('opens the legacy Assessment Agent page to assessors, not other staff', () => {
    expect(canAccess('assessor', '/admin/assessment-agent')).toBe(true);
    expect(canAccess('admin', '/admin/assessment-agent')).toBe(true);
    expect(canAccess('manager', '/admin/assessment-agent')).toBe(false);
    expect(canAccess('candidate', '/admin/assessment-agent')).toBe(false);
  });

  it('opens form preview to admins and assessors only (same as GET /forms/{id})', () => {
    expect(canAccess('admin', '/admin/forms/:formId')).toBe(true);
    expect(canAccess('assessor', '/admin/forms/:formId')).toBe(true);
    for (const role of ['manager', 'governance', 'analytics', 'candidate']) {
      expect(canAccess(role, '/admin/forms/:formId')).toBe(false);
    }
  });

  it('denies unknown paths', () => {
    expect(canAccess('admin', '/no/such/route')).toBe(false);
  });

  // Part 8a (Q1/Q2 answers, 2026-10-27)
  it('applies the product role decisions', () => {
    expect(canAccess('analytics', '/reports')).toBe(false);
    expect(canAccess('analytics', '/reports/:sessionId/:audience')).toBe(false);
    expect(canAccess('candidate', '/reports')).toBe(true);
    expect(canAccess('candidate', '/coach')).toBe(true);
    expect(canAccess('assessor', '/coach')).toBe(true);
    expect(canAccess('manager', '/coach')).toBe(false);
    expect(canAccess('manager', '/share')).toBe(true);
    expect(canAccess('assessor', '/share')).toBe(false);
    expect(canAccess('candidate', '/share/:sessionId')).toBe(false);
    expect(canAccess('governance', '/norms')).toBe(true);
    expect(canAccess('assessor', '/norms')).toBe(false);
    expect(canAccess('manager', '/role-fit/:sessionId/:blueprintId')).toBe(false); // GET /role-fit 403s
    expect(canAccess('analytics', '/role-fit/:sessionId/:blueprintId')).toBe(false);
    expect(canAccess('governance', '/admin/audit')).toBe(false);
    expect(canAccess('governance', '/admin/report-reviews')).toBe(true);
    expect(canAccess('assessor', '/admin/report-reviews')).toBe(true); // BUG-53: own developmental reports
    expect(canAccess('manager', '/admin/report-reviews')).toBe(false);
    expect(canAccess('assessor', '/onboarding')).toBe(false);
  });

  it('keeps the routes any signed-in user needs open', () => {
    for (const role of ['admin', 'assessor', 'manager', 'governance', 'analytics', 'candidate']) {
      for (const p of ['/dashboard', '/profile', '/settings', '/notifications', '/help', '/assessment/:sessionId']) {
        expect(canAccess(role, p), `${role} ${p}`).toBe(true);
      }
    }
  });
});

describe('ROUTE_ROLES', () => {
  it('covers every protected route in AppRoutes', () => {
    for (const p of APP_ROUTE_PATHS) expect(ROUTE_ROLES, p).toHaveProperty([p]);
  });

  it('allows every sidebar link for the role that sees it', () => {
    for (const [role, items] of Object.entries(ROLE_NAV)) {
      for (const { path } of flatten(items)) expect(canAccess(role, path), `${role} ${path}`).toBe(true);
    }
    for (const { path } of [...flatten(ADMIN_NAV), ...ADMIN_BOTTOM]) {
      expect(canAccess('admin', path), `admin ${path}`).toBe(true);
    }
  });
});
