// src/pages/Admin/BlueprintEditor/__tests__/blueprintForm.test.js
//
// Pure-helper tests for the blueprint-editor core: parseBlueprint (BlueprintResponse
// -> editor form state) and buildPayload (form state -> BlueprintUpdate payload).
// These are the testable spine of the editor rewrite — the UI binds to them, so the
// round-trip fidelity asserted here is load-bearing.
import { describe, it, expect } from 'vitest';
import {
  parseBlueprint,
  buildPayload,
  EVIDENCE_SECTIONS,
} from '../blueprintForm';

// A realistic BlueprintResponse straight off the backend (verified shapes).
const SAMPLE_BP = {
  id: '11111111-1111-1111-1111-111111111111',
  blueprint_code: 'BP-PROD-001',
  blueprint_version: '1.2.0',
  role_title: 'Senior Product Manager',
  role_level: 'Senior Manager',
  job_family: 'Product & Innovation', // free-text, NOT a fixed enum value
  critical_outcomes: [
    'Quarterly revenue growth from enterprise accounts',
    'Adoption of new payment rails by tier-1 merchants',
  ],
  critical_tasks: [
    { name: 'Define and maintain the platform roadmap', importance: 5 },
    { name: 'Lead cross-functional discovery', importance: 4 },
  ],
  context_flags: {
    regulated: true,
    innovation_heavy: true,
    high_stakes: false,
    customer_facing: true,
  },
  blueprint_quality_score: 0.83,
  validity_tier: 'selection_ready',
  approval_status: 'approved',
  intake_evidence: {
    role_identity: {
      role_title: 'Senior Product Manager',
      job_family: 'Product & Innovation',
      department: 'Payments Platform',
      geography: 'Remote / US',
      business_unit: 'Merchant Solutions',
      notes: 'Reports to VP of Product.',
    },
    job_purpose: {
      mission: 'Drive end-to-end strategy for the merchant payments platform.',
      expected_outcomes: ['Ship new payment rails', 'Grow enterprise revenue'],
    },
    decision_scope: {
      autonomy_level: 4,
      complexity: 5,
      ambiguity: 4,
      risk: 4,
      notes: 'Owns roadmap prioritization.',
    },
    stakeholder_environment: {
      internal_stakeholders: ['Engineering', 'Design', 'Risk & Compliance'],
      external_stakeholders: ['Enterprise merchants', 'Payment networks'],
      influence_demand: 5,
      conflict_load: 4,
    },
    seniority: {
      level: 'Senior Manager',
      years_experience_expected: 8,
    },
    context: {
      work_mode: 'remote',
      flags: ['regulated', 'fast_growth', 'customer_facing'],
    },
    success_indicators: {
      metrics: ['Activation rate', 'Revenue growth QoQ'],
    },
    failure_risks: {
      derailers: ['Analysis paralysis', 'Shipping without Risk alignment'],
    },
    non_negotiables: {
      requirements: ['Ships B2B/platform products', 'Strong written comms'],
      regulatory: true,
      safety_critical: false,
    },
  },
  dimensions: [
    {
      id: 'd-1',
      blueprint_id: '11111111-1111-1111-1111-111111111111',
      dimension_id: 'D1-IN',
      weight: 0.16,
      required: true,
      excluded: false,
      target_level: 78,
      rationale: 'Complex platform decisions demand integrative reasoning.',
    },
    {
      id: 'd-2',
      blueprint_id: '11111111-1111-1111-1111-111111111111',
      dimension_id: 'D2-AR',
      weight: 0.14,
      required: false,
      excluded: true,
      target_level: null,
      rationale: '',
    },
  ],
};

describe('parseBlueprint', () => {
  it('maps scalar fields straight through', () => {
    const form = parseBlueprint(SAMPLE_BP);
    expect(form.role_title).toBe('Senior Product Manager');
    expect(form.role_level).toBe('Senior Manager');
    expect(form.job_family).toBe('Product & Innovation');
  });

  it('joins critical_outcomes array into a newline textarea string', () => {
    const form = parseBlueprint(SAMPLE_BP);
    expect(form.critical_outcomes).toBe(
      'Quarterly revenue growth from enterprise accounts\n' +
        'Adoption of new payment rails by tier-1 merchants',
    );
  });

  it('normalizes critical_tasks to {name, importance} objects', () => {
    const form = parseBlueprint(SAMPLE_BP);
    expect(form.critical_tasks).toEqual([
      { name: 'Define and maintain the platform roadmap', importance: 5 },
      { name: 'Lead cross-functional discovery', importance: 4 },
    ]);
  });

  it('preserves context_flags booleans', () => {
    const form = parseBlueprint(SAMPLE_BP);
    expect(form.context_flags).toEqual({
      regulated: true,
      innovation_heavy: true,
      high_stakes: false,
      customer_facing: true,
    });
  });

  it('hydrates all intake_evidence categories present in the blueprint', () => {
    const form = parseBlueprint(SAMPLE_BP);
    expect(form.intake_evidence.role_identity.department).toBe('Payments Platform');
    expect(form.intake_evidence.decision_scope.autonomy_level).toBe(4);
    expect(form.intake_evidence.stakeholder_environment.internal_stakeholders).toEqual([
      'Engineering',
      'Design',
      'Risk & Compliance',
    ]);
    expect(form.intake_evidence.non_negotiables.regulatory).toBe(true);
  });

  it('maps dimensions to the editable per-dimension shape', () => {
    const form = parseBlueprint(SAMPLE_BP);
    expect(form.dimensions).toHaveLength(2);
    expect(form.dimensions[0]).toEqual({
      dimension_id: 'D1-IN',
      weight: 0.16,
      required: true,
      excluded: false,
      target_level: 78,
      rationale: 'Complex platform decisions demand integrative reasoning.',
      addressed_demands: [],
    });
    expect(form.dimensions[1].excluded).toBe(true);
    expect(form.dimensions[1].weight).toBe(0.14);
  });

  it('returns safe defaults for an empty blueprint (no throw)', () => {
    expect(() => parseBlueprint({})).not.toThrow();
    const form = parseBlueprint({});
    expect(form.role_title).toBe('');
    expect(form.role_level).toBe('');
    expect(form.job_family).toBe('');
    expect(form.critical_outcomes).toBe('');
    expect(form.critical_tasks).toEqual([]);
    expect(form.dimensions).toEqual([]);
    expect(form.context_flags).toEqual({
      regulated: false,
      innovation_heavy: false,
      high_stakes: false,
      customer_facing: false,
    });
    // Every intake category must be a bind-safe object even when absent.
    expect(typeof form.intake_evidence.decision_scope).toBe('object');
    expect(form.intake_evidence.decision_scope).not.toBeNull();
    expect(Array.isArray(form.intake_evidence.job_purpose.expected_outcomes)).toBe(true);
    expect(form.intake_evidence.job_purpose.expected_outcomes).toEqual([]);
    expect(Array.isArray(form.intake_evidence.stakeholder_environment.internal_stakeholders)).toBe(true);
  });

  it('returns safe defaults for null/undefined input', () => {
    expect(() => parseBlueprint(null)).not.toThrow();
    expect(() => parseBlueprint(undefined)).not.toThrow();
    expect(parseBlueprint(null).role_title).toBe('');
  });
});

describe('buildPayload', () => {
  it('produces a BlueprintUpdate-shaped object with change_type minor', () => {
    const payload = buildPayload(parseBlueprint(SAMPLE_BP));
    expect(payload.change_type).toBe('minor');
    expect(payload.role_title).toBe('Senior Product Manager');
    expect(payload.role_level).toBe('Senior Manager');
  });

  it('trims role_title', () => {
    const form = parseBlueprint(SAMPLE_BP);
    form.role_title = '  Spacey Title  ';
    expect(buildPayload(form).role_title).toBe('Spacey Title');
  });

  it('splits critical_outcomes textarea into a trimmed non-empty array', () => {
    const form = parseBlueprint(SAMPLE_BP);
    form.critical_outcomes = '  First outcome  \n\n  Second outcome\n   \n';
    expect(buildPayload(form).critical_outcomes).toEqual([
      'First outcome',
      'Second outcome',
    ]);
  });

  it('drops critical_tasks with empty names and trims the rest', () => {
    const form = parseBlueprint(SAMPLE_BP);
    form.critical_tasks = [
      { name: '  Real task  ', importance: 5 },
      { name: '   ', importance: 3 },
      { name: '', importance: 2 },
    ];
    expect(buildPayload(form).critical_tasks).toEqual([
      { name: 'Real task', importance: 5 },
    ]);
  });

  it('passes context_flags and intake_evidence through', () => {
    const payload = buildPayload(parseBlueprint(SAMPLE_BP));
    expect(payload.context_flags).toEqual(SAMPLE_BP.context_flags);
    expect(payload.intake_evidence.role_identity.department).toBe('Payments Platform');
  });

  it('maps dimensions to the DimensionCreate-compatible shape', () => {
    const payload = buildPayload(parseBlueprint(SAMPLE_BP));
    expect(payload.dimensions).toEqual([
      {
        dimension_id: 'D1-IN',
        weight: 0.16,
        required: true,
        excluded: false,
        target_level: 78,
        rationale: 'Complex platform decisions demand integrative reasoning.',
        addressed_demands: [],
      },
      {
        dimension_id: 'D2-AR',
        weight: 0.14,
        required: false,
        excluded: true,
        target_level: null,
        rationale: '',
        addressed_demands: [],
      },
    ]);
  });
});

describe('round-trip parseBlueprint -> buildPayload', () => {
  it('preserves free-text job_family, decision_scope, role_identity, dimensions, outcomes', () => {
    const payload = buildPayload(parseBlueprint(SAMPLE_BP));

    // free-text job family is not coerced to an enum
    expect(payload.job_family).toBe('Product & Innovation');

    // intake_evidence sub-keys survive the round trip
    expect(payload.intake_evidence.decision_scope.autonomy_level).toBe(4);
    expect(payload.intake_evidence.role_identity.department).toBe('Payments Platform');

    // dimension weight + excluded flag survive
    const din = payload.dimensions.find((d) => d.dimension_id === 'D1-IN');
    const dar = payload.dimensions.find((d) => d.dimension_id === 'D2-AR');
    expect(din.weight).toBe(0.16);
    expect(dar.excluded).toBe(true);

    // critical_outcomes array -> textarea -> array round-trips exactly
    expect(payload.critical_outcomes).toEqual(SAMPLE_BP.critical_outcomes);
  });
});

describe('top-level identity stays in sync with intake_evidence.role_identity', () => {
  it('mirrors edited role_title / job_family into intake_evidence.role_identity on save', () => {
    const form = parseBlueprint(SAMPLE_BP);
    form.role_title = 'Group Product Lead';
    form.job_family = 'Platform';
    const payload = buildPayload(form);
    // top-level value wins and the shadow copy in role_identity no longer diverges
    expect(payload.role_title).toBe('Group Product Lead');
    expect(payload.intake_evidence.role_identity.role_title).toBe('Group Product Lead');
    expect(payload.intake_evidence.role_identity.job_family).toBe('Platform');
    // other role_identity sub-fields are preserved
    expect(payload.intake_evidence.role_identity.department).toBe('Payments Platform');
  });

  it('trims job_family like role_title', () => {
    const form = parseBlueprint(SAMPLE_BP);
    form.job_family = '  Spacey Family  ';
    expect(buildPayload(form).job_family).toBe('Spacey Family');
  });
});

describe('round-trip preserves data the editor does not render (data-loss regression)', () => {
  // The editor only renders the 9 EVIDENCE_SECTIONS categories and the 4
  // context_flag booleans. Intake writes MORE than that (e.g. key_duties,
  // and context_flags as {flags, work_mode}). Saving must not silently drop
  // the parts the editor has no controls for.
  it('keeps un-rendered top-level intake_evidence categories on save', () => {
    const bp = {
      ...SAMPLE_BP,
      intake_evidence: {
        ...SAMPLE_BP.intake_evidence,
        key_duties: { duties: [{ name: 'Review transactions', importance: 5 }] },
        _suggestions: { dimensions: ['D1-IN'] },
      },
    };
    const payload = buildPayload(parseBlueprint(bp));
    expect(payload.intake_evidence.key_duties).toEqual({
      duties: [{ name: 'Review transactions', importance: 5 }],
    });
    expect(payload.intake_evidence._suggestions).toEqual({ dimensions: ['D1-IN'] });
    // a rendered field still round-trips correctly
    expect(payload.intake_evidence.role_identity.department).toBe('Payments Platform');
  });

  it('keeps un-rendered sub-keys inside a known category on save', () => {
    const bp = {
      ...SAMPLE_BP,
      intake_evidence: {
        ...SAMPLE_BP.intake_evidence,
        role_identity: {
          ...SAMPLE_BP.intake_evidence.role_identity,
          recruiter_owner: 'jdoe', // not declared in EVIDENCE_SECTIONS.role_identity
        },
      },
    };
    const payload = buildPayload(parseBlueprint(bp));
    expect(payload.intake_evidence.role_identity.recruiter_owner).toBe('jdoe');
    expect(payload.intake_evidence.role_identity.department).toBe('Payments Platform');
  });

  it('keeps context_flags.flags and work_mode (intake writes these; editor renders 4 booleans)', () => {
    const bp = {
      ...SAMPLE_BP,
      // The real shape an agent-intake blueprint carries (see intake_service.py).
      context_flags: { flags: ['regulated', 'fast_growth'], work_mode: 'remote' },
    };
    const payload = buildPayload(parseBlueprint(bp));
    expect(payload.context_flags.flags).toEqual(['regulated', 'fast_growth']);
    expect(payload.context_flags.work_mode).toBe('remote');
    // the 4 editor booleans are still present + normalized
    expect(payload.context_flags.regulated).toBe(false);
    expect(payload.context_flags.customer_facing).toBe(false);
  });
});

describe('addressed_demands round-trip', () => {
  test('addressed_demands round-trips through parse then build (not wiped on save)', () => {
    // The link must point at a real outcome: dev 422s dangling indexes.
    const resp = { role_title: 'R', critical_outcomes: ['O1'], dimensions: [
      { dimension_id: 'D1-CE', weight: 1.5, required: true, excluded: false, target_level: 80,
        rationale: 'r', addressed_demands: [{ source: 'critical_outcomes', index: 0 }] },
    ]};
    const form = parseBlueprint(resp);
    expect(form.dimensions[0].addressed_demands).toEqual([{ source: 'critical_outcomes', index: 0 }]);
    const payload = buildPayload(form);
    expect(payload.dimensions[0].addressed_demands).toEqual([{ source: 'critical_outcomes', index: 0 }]);
  });

  test('missing addressed_demands defaults to [] (added/legacy dims)', () => {
    const form = parseBlueprint({ dimensions: [{ dimension_id: 'D2-AR', weight: 1 }] });
    expect(form.dimensions[0].addressed_demands).toEqual([]);
    expect(buildPayload(form).dimensions[0].addressed_demands).toEqual([]);
  });

  // B8: dev checks every link against the lists being saved (422 otherwise).
  const BP = {
    role_title: 'R',
    critical_outcomes: ['O1', 'O2', 'O3'],
    critical_tasks: [{ name: 'T1', importance: 3 }, { name: 'T2', importance: 4 }, { name: 'T3', importance: 2 }],
    dimensions: [{
      dimension_id: 'D1-CE', weight: 1,
      addressed_demands: [
        { source: 'task', index: 0 }, { source: 'task', index: 1 }, { source: 'task', index: 2 },
        { source: 'outcome', index: 2 },
      ],
    }],
  };

  test('deleting a task drops its links and shifts later task links down', () => {
    const form = parseBlueprint(BP);
    form.critical_tasks = form.critical_tasks.filter((_, i) => i !== 1); // delete T2
    expect(buildPayload(form).dimensions[0].addressed_demands).toEqual([
      { source: 'task', index: 0 }, { source: 'task', index: 1 }, { source: 'outcome', index: 2 },
    ]);
  });

  test('deleting an outcome line drops its links and shifts later outcome links down', () => {
    const form = parseBlueprint(BP);
    form.critical_outcomes = 'O2\nO3'; // delete O1
    expect(buildPayload(form).dimensions[0].addressed_demands).toEqual([
      { source: 'task', index: 0 }, { source: 'task', index: 1 }, { source: 'task', index: 2 },
      { source: 'outcome', index: 1 },
    ]);
  });

  test('deleting the linked outcome removes the link', () => {
    const form = parseBlueprint(BP);
    form.critical_outcomes = 'O1\nO2';
    expect(buildPayload(form).dimensions[0].addressed_demands.filter((d) => d.source === 'outcome')).toEqual([]);
  });

  test('editing an item in place keeps its link', () => {
    const form = parseBlueprint(BP);
    form.critical_outcomes = 'O1\nO2\nO3 (renamed)';
    expect(buildPayload(form).dimensions[0].addressed_demands).toContainEqual({ source: 'outcome', index: 2 });
  });

  test('a blank task row does not shift links', () => {
    const form = parseBlueprint(BP);
    form.critical_tasks = [form.critical_tasks[0], { name: '', importance: 3 }, ...form.critical_tasks.slice(1)];
    expect(buildPayload(form).dimensions[0].addressed_demands).toEqual(BP.dimensions[0].addressed_demands);
  });

  test('legacy dangling indexes and string entries are pruned so the save is accepted', () => {
    const form = parseBlueprint({
      ...BP,
      critical_tasks: [{ name: 'T1' }],
      dimensions: [{ dimension_id: 'D1-CE', weight: 1, addressed_demands: [
        'Lead the team', { source: 'task', index: 4 }, { source: 'tasks', index: 0 }, { source: 'banana', index: 0 },
      ] }],
    });
    expect(buildPayload(form).dimensions[0].addressed_demands).toEqual([{ source: 'tasks', index: 0 }]);
  });

  test('every link in the payload is in range', () => {
    const form = parseBlueprint(BP);
    form.critical_tasks = [];
    form.critical_outcomes = '';
    expect(buildPayload(form).dimensions[0].addressed_demands).toEqual([]);
  });
});

describe('EVIDENCE_SECTIONS', () => {
  it('describes every editable intake category', () => {
    const keys = EVIDENCE_SECTIONS.map((s) => s.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        'role_identity',
        'job_purpose',
        'decision_scope',
        'stakeholder_environment',
        'seniority',
        'context',
        'success_indicators',
        'failure_risks',
        'non_negotiables',
      ]),
    );
  });

  it('gives each section a non-empty fields config', () => {
    for (const section of EVIDENCE_SECTIONS) {
      expect(typeof section.key).toBe('string');
      expect(Array.isArray(section.fields)).toBe(true);
      expect(section.fields.length).toBeGreaterThan(0);
      for (const field of section.fields) {
        expect(typeof field.key).toBe('string');
        expect(typeof field.type).toBe('string');
      }
    }
  });

  it('models decision_scope as 1-5 sliders and lists as list type', () => {
    const ds = EVIDENCE_SECTIONS.find((s) => s.key === 'decision_scope');
    const autonomy = ds.fields.find((f) => f.key === 'autonomy_level');
    expect(autonomy.type).toBe('slider');
    expect(autonomy.min).toBe(1);
    expect(autonomy.max).toBe(5);

    const si = EVIDENCE_SECTIONS.find((s) => s.key === 'success_indicators');
    expect(si.fields.find((f) => f.key === 'metrics').type).toBe('list');
  });
});
