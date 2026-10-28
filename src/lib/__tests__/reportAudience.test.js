import { describe, it, expect } from 'vitest';
import { defaultAudienceForRole, allowedAudiencesForRole } from '@/lib/reportAudience';

// F-02: candidates were sent to the full admin report (exact scores, flags,
// internal details). Policy from the product answers (plan Part 8a, Q1).
describe('report audience per role', () => {
  it.each([
    ['admin', 'admin', ['admin', 'candidate', 'assessor', 'hiring_manager']],
    ['governance', 'admin', ['admin']],
    ['assessor', 'assessor', ['assessor']],
    ['manager', 'hiring_manager', ['hiring_manager']],
    ['candidate', 'candidate', ['candidate']],
  ])('%s opens %s and may open %j', (role, def, allowed) => {
    expect(defaultAudienceForRole(role)).toBe(def);
    expect(allowedAudiencesForRole(role)).toEqual(allowed);
  });

  it('gives analytics no individual reports', () => {
    expect(defaultAudienceForRole('analytics')).toBeNull();
    expect(allowedAudiencesForRole('analytics')).toEqual([]);
  });

  it.each([undefined, null, 'user', 'something-new', 'constructor'])('treats role %s as a candidate', (role) => {
    expect(defaultAudienceForRole(role)).toBe('candidate');
    expect(allowedAudiencesForRole(role)).toEqual(['candidate']);
  });

  it('returns a copy callers cannot mutate into the policy', () => {
    allowedAudiencesForRole('admin').push('x');
    expect(allowedAudiencesForRole('admin')).not.toContain('x');
  });
});
