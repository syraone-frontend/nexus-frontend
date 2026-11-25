import { describe, it, expect } from 'vitest';
import { availableTransitions, computeBlueprintDiff, isEmptyDiff } from '../lifecycle';

describe('availableTransitions', () => {
  it('gives governance every valid next state', () => {
    expect(availableTransitions('under_review', 'governance')).toEqual(['approved', 'draft']);
    expect(availableTransitions('approved', 'governance')).toEqual(['validated', 'deprecated']);
    expect(availableTransitions('deprecated', 'governance')).toEqual(['archived']);
    expect(availableTransitions('archived', 'governance')).toEqual([]);
  });

  it('never offers approve/validate to admin', () => {
    expect(availableTransitions('under_review', 'admin')).toEqual(['draft']);
    expect(availableTransitions('approved', 'admin')).toEqual(['deprecated']);
  });

  it('lets an assessor owner-approve from draft but never validate', () => {
    expect(availableTransitions('draft', 'assessor')).toEqual(['under_review', 'approved']);
    expect(availableTransitions('approved', 'assessor')).toEqual(['deprecated']);
  });

  it('gives read-only and unknown roles nothing', () => {
    for (const role of ['manager', 'analytics', 'candidate', undefined]) {
      expect(availableTransitions('approved', role)).toEqual([]);
    }
  });
});

describe('computeBlueprintDiff', () => {
  const a = {
    role_title: 'Analyst', role_level: 'IC', blueprint_version: '1.0.0', approval_status: 'approved',
    critical_outcomes: ['Ship reports'], evidence_sources: ['JD'],
    dimensions: [
      { dimension_id: 'D1-CE', weight: 0.2, required: true, excluded: false },
      { dimension_id: 'D2-NR', weight: 0.3, required: false, excluded: false },
    ],
  };
  const b = {
    role_title: 'Senior Analyst', role_level: 'IC', blueprint_version: '1.1.0', approval_status: 'draft',
    critical_outcomes: ['Ship reports', 'Mentor juniors'], evidence_sources: [],
    dimensions: [
      { dimension_id: 'D1-CE', weight: 0.25, required: true, excluded: false },
      { dimension_id: 'D3-EI', weight: 0.1, required: true, excluded: false },
    ],
  };

  it('reports scalar, list and dimension changes', () => {
    const d = computeBlueprintDiff(a, b);
    expect(d.fields.map((f) => f.field)).toEqual(['role_title', 'blueprint_version', 'approval_status']);
    expect(d.lists).toEqual([
      { field: 'critical_outcomes', added: ['Mentor juniors'], removed: [] },
      { field: 'evidence_sources', added: [], removed: ['JD'] },
    ]);
    expect(d.dimensions.map((x) => [x.dimension_id, x.kind])).toEqual([
      ['D1-CE', 'changed'], ['D2-NR', 'removed'], ['D3-EI', 'added'],
    ]);
    expect(d.dimensions[0].changes).toEqual([{ field: 'weight', before: 0.2, after: 0.25 }]);
  });

  it('is empty for identical blueprints', () => {
    expect(isEmptyDiff(computeBlueprintDiff(a, a))).toBe(true);
  });
});
