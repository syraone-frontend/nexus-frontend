import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n';

const { getMock, postMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  postMock: vi.fn(),
}));

vi.mock('@/lib/http', () => ({
  default: { get: getMock, post: postMock },
  translateError: (error) => error?.message || 'error',
}));

vi.mock('@/hooks/useAuth', () => ({
  // Admin: under the audience policy only admins and governance open the admin report
  useAuth: () => ({ user: { role: 'admin', full_name: 'Test Admin' } }),
}));

import ReportViewer from '../ReportViewer';

const restrictedReport = {
  id: 'report-1',
  session_id: 'session-123',
  audience_type: 'admin',
  validity_state: 'PASS_WITH_LIMITS',
  release_decision: 'restricted_pending_review',
  human_review_required: true,
  interpretation_restricted: true,
  review_reason_codes: ['QUALITY_RELIABILITY_BELOW_THRESHOLD', 'QUALITY_COVERAGE_BELOW_THRESHOLD'],
  triggers_fired: ['PILOT_MODEL'],
  restriction_notice: 'Interpretive conclusions are restricted pending human review.',
  generated_at: '2026-07-27T10:00:00Z',
  subject_name: 'Candidate Subject',
  layer_a: {
    title: 'Nexus Assessment Report — Admin',
    purpose: 'Selection Support',
    validity_state: 'PASS_WITH_LIMITS',
    scoring_version: '1.0.0-provisional',
    reporting_policy_version: 'rp_v1.0',
    release_decision: 'restricted_pending_review',
    human_review_required: true,
    interpretation_restricted: true,
    quality_metrics: { reliability: 72, validity: 43, fairness: 78, coverage: 43 },
    quality_thresholds: { reliability: 80, validity: 85, fairness: 70, coverage: 90 },
  },
  layer_b: {
    dimensions: [
      {
        dimension_id: 'D1-CE',
        domain_id: 'D1',
        name: 'Conscientious Execution',
        standardized_score: 70,
        confidence_band: 'high',
        item_count: 12,
        output_state: 'VISIBLE_WITH_CAUTION',
      },
      {
        dimension_id: 'D2-AR',
        domain_id: 'D2',
        name: 'Abstract Reasoning',
        standardized_score: 92,
        confidence_band: 'unacceptable',
        item_count: 5,
        output_state: 'NOT_RELIABLY_MEASURED',
        not_reliably_measured: true,
      },
    ],
  },
  layer_c: { domain_summaries: [] },
  layer_d: { facet_details: [] },
  layer_e: {
    release_decision: 'restricted_pending_review',
    human_review_required: true,
    interpretation_restricted: true,
    output_states: { 'D1-CE': 'VISIBLE_WITH_CAUTION', 'D2-AR': 'NOT_RELIABLY_MEASURED' },
  },
  visibility_ledger: [],
  salience_scores: {},
  narrative_blocks: [{ type: 'summary', text: 'This conclusion must not render.' }],
  disclaimers: ['Human review is required before use.'],
};

describe('restricted report viewer', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('en');
    vi.stubGlobal('IntersectionObserver', class {
      observe() {}
      disconnect() {}
    });
    getMock.mockImplementation((url) => {
      if (url.includes('/pdf/domains')) return Promise.resolve({ data: { domains: [] } });
      return Promise.resolve({ data: restrictedReport });
    });
  });

  it('keeps every dimension visible while suppressing interpretive conclusions', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/reports/session-123/admin']}>
        <Routes>
          <Route path="/reports/:sessionId/:audience" element={<ReportViewer />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Complete Score Grid')).toBeInTheDocument();
    await waitFor(() => expect(container.querySelectorAll('.nr-cell-audit')).toHaveLength(2));

    expect(screen.getByText('D1-CE')).toBeInTheDocument();
    expect(screen.getByText('D2-AR')).toBeInTheDocument();
    expect(screen.getByText('Candidate Subject')).toBeInTheDocument();
    expect(screen.getByText('Not reliably measured')).toBeInTheDocument();
    expect(screen.getByText('72%')).toBeInTheDocument();
    expect(screen.getAllByText('43%')).toHaveLength(2);
    expect(screen.getAllByText('Fail')).toHaveLength(3);
    expect(container.querySelector('.nr-ring')).not.toBeInTheDocument();
    expect(screen.queryByText('Executive Summary')).not.toBeInTheDocument();
    expect(screen.queryByText('Signature Strengths')).not.toBeInTheDocument();
    expect(screen.queryByText('Domain Breakdown')).not.toBeInTheDocument();
    expect(screen.queryByText('This conclusion must not render.')).not.toBeInTheDocument();
  });
});
