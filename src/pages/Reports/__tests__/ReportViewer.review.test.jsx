import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n';

const { getMock, postMock, auth } = vi.hoisted(() => ({
  getMock: vi.fn(),
  postMock: vi.fn(),
  auth: { role: 'candidate' },
}));

vi.mock('@/lib/http', () => ({
  default: { get: getMock, post: postMock },
  translateError: (error) => error?.message || 'error',
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { role: auth.role, full_name: 'Someone' } }),
}));

import ReportViewer from '../ReportViewer';

const heldReport = {
  id: 'report-admin',
  session_id: 'session-1',
  audience_type: 'admin',
  served_audience: 'admin',
  release_decision: 'restricted_pending_review',
  human_review_required: true,
  interpretation_restricted: true,
  review_reason_codes: ['QUALITY_COVERAGE_BELOW_THRESHOLD'],
  layer_a: { title: 'Nexus Assessment Report — Admin', interpretation_restricted: true, quality_metrics: { coverage: 40 }, quality_thresholds: { coverage: 90 } },
  layer_b: { dimensions: [{ dimension_id: 'D1-CE', domain_id: 'D1', standardized_score: 70, output_state: 'VISIBLE' }] },
  layer_c: { domain_summaries: [] },
  layer_e: { interpretation_restricted: true },
  narrative_blocks: [],
  disclaimers: [],
};

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/reports/:sessionId/:audience" element={<ReportViewer />} />
        <Route path="/reports" element={<div>list</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('report viewer review flow', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('en');
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
  });

  it('shows a candidate a plain "being reviewed" state, never the quality table', async () => {
    auth.role = 'candidate';
    getMock.mockResolvedValue({ data: heldReport });
    renderAt('/reports/session-1/candidate');
    expect(await screen.findByText('Your report is being reviewed')).toBeInTheDocument();
    expect(screen.queryByText('Complete Score Grid')).not.toBeInTheDocument();
  });

  it('maps the backend RESULTS_NOT_READY hold to the same candidate state', async () => {
    auth.role = 'candidate';
    getMock.mockRejectedValue({ response: { status: 409, data: { error_code: 'RESULTS_NOT_READY' } } });
    renderAt('/reports/session-1/candidate');
    expect(await screen.findByText('Your report is being reviewed')).toBeInTheDocument();
  });

  it('lets governance approve every held row of the session, then reloads', async () => {
    auth.role = 'governance';
    getMock.mockImplementation((url) => {
      if (url.includes('/pdf/domains')) return Promise.resolve({ data: { domains: [] } });
      if (url === '/reports/session/session-1') {
        return Promise.resolve({ data: [heldReport, { ...heldReport, id: 'report-cand', audience_type: 'candidate' }] });
      }
      return Promise.resolve({ data: heldReport });
    });
    postMock.mockResolvedValue({ data: { status: 'approved' } });
    renderAt('/reports/session-1/admin');
    fireEvent.click(await screen.findByRole('button', { name: 'Approve and release' }));
    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(2));
    expect(postMock).toHaveBeenCalledWith('/reports/report-admin/review', { status: 'approved' });
    expect(postMock).toHaveBeenCalledWith('/reports/report-cand/review', { status: 'approved' });
  });

  // BUG-53: an assessor decides their own candidates' developmental reports
  // (PRD 9.11); hiring-support reports stay with governance.
  it.each([
    ['developmental', true],
    ['hiring_support_validated_blueprint', false],
  ])('assessor review bar on a %s report: %s', async (useCase, shown) => {
    auth.role = 'assessor';
    const report = { ...heldReport, use_case: useCase, audience_type: 'assessor', served_audience: 'assessor' };
    getMock.mockImplementation((url) => {
      if (url.includes('/pdf/domains')) return Promise.resolve({ data: { domains: [] } });
      if (url === '/reports/session/session-1') return Promise.resolve({ data: [report] });
      return Promise.resolve({ data: report });
    });
    renderAt('/reports/session-1/assessor');
    await screen.findAllByText(/D1-CE/);
    if (shown) {
      expect(await screen.findByRole('button', { name: 'Approve and release' })).toBeInTheDocument();
    } else {
      expect(screen.queryByRole('button', { name: 'Approve and release' })).not.toBeInTheDocument();
    }
  });

  it('generates a missing audience only once', async () => {
    auth.role = 'admin';
    let generated = false;
    getMock.mockImplementation((url) => {
      if (url.includes('/pdf/domains')) return Promise.resolve({ data: { domains: [] } });
      if (url.includes('/audience/hiring_manager') && !generated) {
        return Promise.reject({ response: { status: 404 } });
      }
      return Promise.resolve({ data: { ...heldReport, release_decision: 'auto_release', interpretation_restricted: false, layer_a: {}, layer_e: {} } });
    });
    postMock.mockImplementation(() => { generated = true; return Promise.resolve({ data: { reports: [{ audience: 'hiring_manager', ok: true }] } }); });
    renderAt('/reports/session-1/hiring_manager');
    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(1));
    expect(postMock.mock.calls[0][0]).toContain('/reports/generate/session-1?audiences=hiring_manager');
  });

  it('sends one decision per run when the queue has run-level entries, and hides the bar after a reject', async () => {
    auth.role = 'governance';
    getMock.mockImplementation((url) => {
      if (url.includes('/pdf/domains')) return Promise.resolve({ data: { domains: [] } });
      if (url === '/reports/review-queue') {
        return Promise.resolve({ data: [{ report_id: 'report-admin', report_ids: ['report-admin', 'report-cand'], session_id: 'session-1' }] });
      }
      return Promise.resolve({ data: heldReport });
    });
    postMock.mockResolvedValue({ data: { status: 'rejected' } });
    renderAt('/reports/session-1/admin');
    fireEvent.click(await screen.findByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(1));
    expect(postMock).toHaveBeenCalledWith('/reports/report-admin/review', { status: 'rejected' });
    // The report reloads (still held after a reject) without the decision bar
    const reportGets = () => getMock.mock.calls.filter(([u]) => u.startsWith('/reports/session/session-1/audience/admin')).length;
    await waitFor(() => expect(reportGets()).toBe(2));
    expect((await screen.findAllByText(/Release restricted/i)).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('review-decision-bar')).not.toBeInTheDocument();
  });
});
