import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import i18n from '@/i18n';

const { getMock, postMock, auth } = vi.hoisted(() => ({
  getMock: vi.fn(),
  postMock: vi.fn(),
  auth: { user: { role: 'candidate' } },
}));

vi.mock('@/lib/http', () => ({
  default: { get: getMock, post: postMock },
  translateError: (error) => error?.response?.data?.detail || error?.message || 'error',
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('../admin/CinematicAdminReport', () => ({
  default: ({ audienceSwitcher }) => <div>ADMIN CINEMATIC{audienceSwitcher}</div>,
}));

import ReportViewer from '../ReportViewer';

const REPORT = {
  id: 'r1',
  session_id: 's1',
  generated_at: '2026-07-27T10:00:00Z',
  subject_name: 'Sam',
  layer_a: { title: 'Report', quality_metrics: {}, quality_thresholds: {} },
  layer_b: { dimensions: [
    { dimension_id: 'D2-SST', domain_id: 'D2', standardized_score: 17, output_state: 'VISIBLE', confidence_band: 'MODERATE' },
    { dimension_id: 'D1-CE', domain_id: 'D1', standardized_score: null, output_state: 'NOT_RELIABLY_MEASURED' },
    { dimension_id: 'D4-RC', domain_id: 'D4', standardized_score: null, output_state: 'HIDDEN' },
  ] },
  layer_c: { domain_summaries: [] },
  layer_d: { facet_details: [] },
  layer_e: {},
  narrative_blocks: [],
  disclaimers: [],
};

function Where() {
  const loc = useLocation();
  return <div data-testid="where">{loc.pathname}</div>;
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Where />
      <Routes>
        <Route path="/reports/:sessionId/:audience" element={<ReportViewer />} />
        <Route path="/unauthorized" element={<div>FORBIDDEN</div>} />
      </Routes>
    </MemoryRouter>,
  );
}


beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
  getMock.mockImplementation((url) => {
    if (url.includes('/pdf/domains')) return Promise.resolve({ data: { domains: [] } });
    return Promise.resolve({ data: REPORT });
  });
});

// BUG-32 / PRD §8.11
describe('candidate report with withheld dimensions', () => {
  it('says withheld dimensions exist and does not anchor on one low score', async () => {
    auth.user = { role: 'candidate' };
    renderAt('/reports/s1/candidate');
    expect(await screen.findByTestId('withheld-note')).toHaveTextContent('(2)');
    expect(screen.queryByText(/anchors on/i)).toBeNull();
    expect(screen.queryByText(/main development area/i)).toBeNull();
    expect(screen.queryByText(/1 measured dimensions/)).toBeNull();
  });
});
