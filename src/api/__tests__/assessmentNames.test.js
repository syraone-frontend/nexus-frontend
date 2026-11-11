import { describe, it, expect, vi } from 'vitest';

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));
vi.mock('@/lib/http', () => ({ default: { get: getMock } }));

import { fetchAssessmentNames, assessmentNameFor, withAssessmentNames } from '../assessmentNames';

describe('assessmentNames', () => {
  it('maps session id -> trimmed form_name, skipping blank names', async () => {
    getMock.mockResolvedValue({ data: [
      { id: 's1', form_name: '  Product Lead  ' },
      { id: 's2', form_name: '' },
      { id: 's3', form_name: null },
    ] });
    expect(await fetchAssessmentNames()).toEqual({ s1: 'Product Lead' });
    expect(getMock).toHaveBeenCalledWith('/sessions/admin/all?include_voided=true');
  });

  it('prefers a name on the report row, then the lookup, else null (never the candidate)', () => {
    const names = { s1: 'From session' };
    expect(assessmentNameFor({ session_id: 's1', assessment_name: 'From row' }, names)).toBe('From row');
    expect(assessmentNameFor({ session_id: 's1', subject_name: 'Nagham' }, names)).toBe('From session');
    expect(assessmentNameFor({ session_id: 's9', subject_name: 'Nagham' }, names)).toBeNull();
  });

  it('enriches rows without mutating them', () => {
    const rows = [{ session_id: 's1', subject_name: 'A' }];
    const out = withAssessmentNames(rows, { s1: 'X' });
    expect(out[0]).toEqual({ session_id: 's1', subject_name: 'A', assessment_name: 'X' });
    expect(rows[0].assessment_name).toBeUndefined();
  });
});
