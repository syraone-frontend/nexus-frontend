import { describe, it, expect } from 'vitest';
import { canAccess } from '@/routes/routeAccess';

// Roles mirror the backend guards: POST /teams/aggregate (admin, manager,
// analytics); GET/POST /outcomes (admin, governance write; assessors read their own).
describe('w3 outcomes/teams route roles', () => {
  it('opens the team view to admin, manager and analytics only', () => {
    for (const r of ['admin', 'manager', 'analytics']) expect(canAccess(r, '/teams'), r).toBe(true);
    for (const r of ['assessor', 'governance', 'candidate', undefined]) expect(canAccess(r, '/teams'), String(r)).toBe(false);
  });

  it('keeps candidates, analytics and managers out of outcome records', () => {
    for (const r of ['admin', 'governance', 'assessor']) expect(canAccess(r, '/admin/outcomes'), r).toBe(true);
    for (const r of ['manager', 'analytics', 'candidate', undefined]) expect(canAccess(r, '/admin/outcomes'), String(r)).toBe(false);
  });
});
