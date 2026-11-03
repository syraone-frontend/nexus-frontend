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
  layer_b: { dimensions: [] },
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

const requested = (aud) => getMock.mock.calls.some(([url]) => url.includes(`/audience/${aud}`));

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
  getMock.mockImplementation((url) => {
    if (url.includes('/pdf/domains')) return Promise.resolve({ data: { domains: [] } });
    return Promise.resolve({ data: REPORT });
  });
});

// F-02 / plan Part 8a (Q1)
describe('ReportViewer audience guard', () => {
  it('redirects a candidate away from the admin report before fetching it', async () => {
    auth.user = { role: 'candidate' };
    renderAt('/reports/s1/admin');

    expect(await screen.findByText('Sam')).toBeInTheDocument();
    expect(screen.getByTestId('where').textContent).toBe('/reports/s1/candidate');
    expect(requested('admin')).toBe(false);
    expect(requested('candidate')).toBe(true);
  });

  it('sends an assessor to the assessor report', async () => {
    auth.user = { role: 'assessor' };
    renderAt('/reports/s1/admin');

    await screen.findByText('Sam');
    expect(screen.getByTestId('where').textContent).toBe('/reports/s1/assessor');
    expect(requested('admin')).toBe(false);
  });

  it('keeps analytics out of individual reports', async () => {
    auth.user = { role: 'analytics' };
    renderAt('/reports/s1/candidate');

    expect(await screen.findByText('FORBIDDEN')).toBeInTheDocument();
    expect(getMock).not.toHaveBeenCalled();
  });

  it('shows the audience switcher only with every allowed audience for admins', async () => {
    auth.user = { role: 'admin' };
    renderAt('/reports/s1/candidate');

    await screen.findByText('Sam');
    for (const name of ['Admin', 'Candidate', 'Assessor', 'Hiring Mgr']) {
      expect(screen.getByRole('button', { name: new RegExp(`^${name}$`, 'i') })).toBeInTheDocument();
    }
  });

  it('keeps the switcher on the cinematic admin report so admins can switch back', async () => {
    auth.user = { role: 'admin' };
    renderAt('/reports/s1/admin');

    await screen.findByText('ADMIN CINEMATIC');
    for (const name of ['Admin', 'Candidate', 'Assessor', 'Hiring Mgr']) {
      expect(screen.getByRole('button', { name: new RegExp(`^${name}$`, 'i') })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: /^admin$/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('does not offer other audiences to a manager, but shows which view is open', async () => {
    auth.user = { role: 'manager' };
    renderAt('/reports/s1/hiring_manager');

    await screen.findByText('Sam');
    expect(screen.queryByRole('button', { name: /^admin$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^candidate$/i })).not.toBeInTheDocument();
    const switcher = screen.getByTestId('audience-switcher');
    expect(switcher).toHaveTextContent('Hiring Mgr');
    expect(switcher).toHaveAttribute('title', i18n.t('reports:admin.viewer.audienceSwitcher.lockedHint'));
  });

  // Backend answer Q14: hiring_manager reports are not generated automatically
  // yet, and a manager cannot generate one.
  it('tells a manager the report is not ready instead of showing a raw 404', async () => {
    auth.user = { role: 'manager' };
    getMock.mockImplementation((url) => (url.includes('/audience/')
      ? Promise.reject({ response: { status: 404, data: { detail: 'Not Found' } } })
      : Promise.resolve({ data: { domains: [] } })));
    renderAt('/reports/s1/hiring_manager');

    expect(await screen.findByText(i18n.t('reports:viewer.error.notReady'))).toBeInTheDocument();
    expect(screen.queryByText('Not Found')).not.toBeInTheDocument();
    expect(postMock).not.toHaveBeenCalled();
  });
});
