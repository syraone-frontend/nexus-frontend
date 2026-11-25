import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n';

vi.stubGlobal('IntersectionObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
});

vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn(() => Promise.resolve({ data: { domains: [] } })),
  },
  translateError: (err) => err?.message || 'error',
}));

import CinematicAdminReport from '../CinematicAdminReport';

const report = {
  id: 'r1',
  session_id: '2528f7bb-0000-0000-0000-000000000000',
  subject_name: 'Candidate Test',
  use_case: 'developmental',
  validity_state: 'PASS_WITH_LIMITS',
  release_decision: 'auto_release',
  reporting_policy_version: 'v1',
  layer_a: {
    subject_name: 'Candidate Test',
    scoring_version: 'scoring-v1',
    purpose: 'developmental',
  },
  layer_b: {
    dimensions: [
      {
        dimension_id: 'D1-IN',
        domain_id: 'D1',
        standardized_score: 72,
        confidence: 'high',
        item_count: 4,
        output_state: 'VISIBLE',
      },
      {
        dimension_id: 'D2-VR',
        domain_id: 'D2',
        standardized_score: 48,
        confidence: 'moderate',
        item_count: 4,
        output_state: 'VISIBLE',
      },
      {
        dimension_id: 'D5-ED',
        domain_id: 'D5',
        standardized_score: 35,
        confidence: 'moderate',
        item_count: 4,
        output_state: 'VISIBLE',
      },
    ],
  },
  layer_e: {
    qc_flag_count: 0,
    visibility_summary: { visible: 3, hidden: 0 },
  },
};

describe('CinematicAdminReport i18n', () => {
  it('does not render raw cinematic translation keys', async () => {
    await i18n.changeLanguage('en');
    const { container } = render(
      <MemoryRouter>
        <CinematicAdminReport report={report} />
      </MemoryRouter>
    );

    expect(await screen.findByRole('button', { name: /download pdf/i })).toBeInTheDocument();
    expect(container.textContent).toContain('Profile Overview');
    // BUG-33 / PRD Key Decision #4: no composite anywhere in the admin report.
    expect(container.textContent).not.toMatch(/composite/i);
    expect(container.textContent).not.toContain('/ 100');
    expect(container.textContent).not.toContain('cinematic.actions');
    expect(container.textContent).not.toContain('cinematic.hero');
    expect(container.textContent).not.toContain('cinematic.summary');
    expect(container.textContent).not.toContain('admin.cinematic');
  });

  it('renders domain and dimension labels in Arabic when Arabic is active', async () => {
    await i18n.changeLanguage('ar');
    const { container } = render(
      <MemoryRouter>
        <CinematicAdminReport report={report} />
      </MemoryRouter>
    );

    expect(await screen.findByRole('button', { name: /PDF/i })).toBeInTheDocument();
    expect(container.textContent).toContain('الشخصية وأسلوب العمل');
    expect(container.textContent).toContain('التفكير وحل المشكلات');
    expect(container.textContent).toContain('الفاعلية في بيئة العمل');
    expect(container.textContent).toContain('النزاهة');
    expect(container.textContent).not.toContain('Character & Work Style');
    expect(container.textContent).not.toContain('Thinking & Problem Solving');
    expect(container.textContent).not.toContain('Workplace Effectiveness');
    await i18n.changeLanguage('en');
  });
});
