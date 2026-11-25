/* BUG-56: the Evidence Recap printed raw captured values — "Decision Scope
   2 · 2 · 4 · 4", "Stakeholder Environment 3 · 4 · Customers…", "Context:
   onsite", "Seniority Professional · 3" — and the header showed the raw
   role_level. Scales, enum codes and years now render as labels, EN and AR. */
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, test, expect, beforeEach, afterAll } from 'vitest';
import i18n from '@/i18n';
import { summariseEvidence } from '../evidenceSummary';

const mockGet = vi.fn();
vi.mock('@/lib/http', () => ({
  default: { get: (...a) => mockGet(...a), post: vi.fn() },
}));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

import BlueprintSummary from '../BlueprintSummary';

const EVIDENCE = {
  decision_scope: { autonomy_level: 2, complexity: 2, ambiguity: 4, risk: 4 },
  stakeholder_environment: {
    internal_stakeholders: ['Engineering'],
    external_stakeholders: ['Customers'],
    influence_demand: 3,
    conflict_load: 4,
  },
  seniority: { level: 'Professional', years_experience_expected: 3 },
  context: { work_mode: 'onsite', flags: ['customer_facing', 'fast_growth'] },
};

const BP = {
  id: 'bp-1',
  role_title: 'Product Owner',
  role_level: 'Senior Leader',
  job_family: 'Product Management',
  approval_status: 'draft',
  dimensions: [],
};

const tFor = (lng) => i18n.getFixedT(lng, 'admin');

beforeEach(() => {
  vi.clearAllMocks();
  mockGet.mockImplementation((url) =>
    Promise.resolve({ data: String(url).startsWith('/blueprints/') ? BP : [] }),
  );
});
afterAll(async () => {
  await i18n.changeLanguage('en');
});

describe('summariseEvidence labels (EN)', () => {
  const t = tFor('en');
  test('decision scope reads as labelled 1–5 scales', () => {
    expect(summariseEvidence(EVIDENCE.decision_scope, t)).toBe(
      'Autonomy level 2/5 · Complexity 2/5 · Ambiguity 4/5 · Risk 4/5',
    );
  });
  test('stakeholder scales are labelled', () => {
    const out = summariseEvidence(EVIDENCE.stakeholder_environment, t);
    expect(out).toContain('Customers');
    expect(out).toContain('Influence demand 3/5');
    expect(out).toContain('Conflict load 4/5');
  });
  test('context and seniority codes become labels', () => {
    expect(summariseEvidence(EVIDENCE.context, t)).toBe('On-site · Customer-facing, Fast growth');
    expect(summariseEvidence(EVIDENCE.seniority, t)).toBe('Professional · 3 years of experience');
    expect(summariseEvidence({ years_experience_expected: 1 }, t)).toBe('1 year of experience');
  });
});

describe('summariseEvidence labels (AR)', () => {
  const t = tFor('ar');
  test('no English labels or raw codes remain', () => {
    const scope = summariseEvidence(EVIDENCE.decision_scope, t);
    expect(scope).toBe('مستوى الاستقلالية 2 من 5 · درجة التعقيد 2 من 5 · درجة الغموض 4 من 5 · درجة المخاطرة 4 من 5');
    expect(summariseEvidence(EVIDENCE.context, t)).toBe('حضوري في موقع العمل · تواصل مع العملاء, نمو سريع');
    expect(summariseEvidence(EVIDENCE.seniority, t)).toBe('اختصاصي · خبرة 3 سنوات');
    for (const out of [scope, summariseEvidence(EVIDENCE.context, t), summariseEvidence(EVIDENCE.seniority, t)]) {
      expect(out).not.toMatch(/onsite|customer_facing|Professional|[a-z]_[a-z]/);
    }
  });
});

describe('BlueprintSummary recap + header', () => {
  const renderIt = () =>
    render(
      <MemoryRouter>
        <BlueprintSummary blueprintId="bp-1" evidence={EVIDENCE} />
      </MemoryRouter>,
    );

  test('EN: labelled recap rows, labelled level, expanded row uses field labels', async () => {
    await i18n.changeLanguage('en');
    renderIt();
    await waitFor(() => expect(screen.getByText('Product Owner')).toBeInTheDocument());
    expect(screen.getByText('Senior Leader')).toBeInTheDocument();
    expect(screen.getByText('On-site · Customer-facing, Fast growth')).toBeInTheDocument();
    expect(screen.queryByText(/2 · 2 · 4 · 4/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Professional · 3 years of experience'));
    expect(screen.getByText('Expected experience (years)')).toBeInTheDocument();
    expect(screen.getByText('3 years of experience')).toBeInTheDocument();
    // BUG-57: the expanded row already names the field, so scales show "n/5"
    fireEvent.click(screen.getByText('Autonomy level 2/5 · Complexity 2/5 · Ambiguity 4/5 · Risk 4/5'));
    expect(screen.getAllByText('4/5')).toHaveLength(2);
  });

  test('AR: header level and recap are Arabic', async () => {
    await i18n.changeLanguage('ar');
    renderIt();
    await waitFor(() => expect(screen.getByText('قائد أول')).toBeInTheDocument());
    expect(screen.getByText('حضوري في موقع العمل · تواصل مع العملاء, نمو سريع')).toBeInTheDocument();
    fireEvent.click(screen.getByText('حضوري في موقع العمل · تواصل مع العملاء, نمو سريع'));
    expect(screen.getByText('نمط العمل')).toBeInTheDocument();
    expect(screen.queryByText('onsite')).not.toBeInTheDocument();
  });
});
