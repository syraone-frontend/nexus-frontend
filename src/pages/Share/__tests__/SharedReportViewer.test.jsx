import { describe, it, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '@/i18n';

// F-03: the viewer went through the signed-in client, so an anonymous visitor
// got a 401 → redirect to /login, and it called /reports/{id}/{audience},
// which does not exist. Backend answer (plan Part 8a, Q3): resolve returns
// only session_id/audience/expires_at; the report comes from a token endpoint.
vi.mock('@/lib/publicHttp', () => ({ publicApi: { get: vi.fn() } }));
vi.mock('@/lib/http', () => ({
  default: { get: vi.fn() },
  translateError: (e) => e?.response?.data?.detail || e?.message || 'error',
}));
vi.mock('@/pages/Reports/admin/CinematicAdminReport', () => ({ default: () => <div>REPORT</div> }));

import { publicApi } from '@/lib/publicHttp';
import api from '@/lib/http';
import { SharedReportViewer } from '../ShareReport';

const RESOLVED = { data: { session_id: 's1', audience: 'hiring_manager', expires_at: null } };
const notFound = () => {
  const err = new Error('Request failed with status code 404');
  err.response = { status: 404, data: { detail: 'Not Found' } };
  return err;
};

function renderAt(token = 'tok') {
  return render(
    <MemoryRouter initialEntries={[`/shared/${token}`]}>
      <Routes>
        <Route path="/shared/:token" element={<SharedReportViewer />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  window.history.replaceState({}, '', '/shared/tok');
  await i18n.changeLanguage('en');
});

describe('SharedReportViewer', () => {
  it('loads the report anonymously through the token endpoint', async () => {
    publicApi.get.mockImplementation((url) => Promise.resolve(
      url === '/shares/resolve/tok' ? RESOLVED : { data: { id: 'r1' } },
    ));
    renderAt();

    expect(await screen.findByText('REPORT')).toBeInTheDocument();
    expect(publicApi.get).toHaveBeenCalledWith('/shares/resolve/tok/report');
    expect(api.get).not.toHaveBeenCalled();
  });

  it('shows the expired card on 410', async () => {
    publicApi.get.mockRejectedValue({ response: { status: 410 } });
    renderAt();
    expect(await screen.findByText('Link no longer valid')).toBeInTheDocument();
  });

  it('says viewing is not available yet while the token report endpoint is missing', async () => {
    publicApi.get.mockImplementation((url) => (url === '/shares/resolve/tok'
      ? Promise.resolve(RESOLVED)
      : Promise.reject(notFound())));
    renderAt();

    expect(await screen.findByText('Report not available yet')).toBeInTheDocument();
    expect(screen.getByText(/shared read-only view/i)).toBeInTheDocument();
    expect(window.location.pathname).toBe('/shared/tok');
  });

  it('shows the error card for an unknown link without redirecting to login', async () => {
    publicApi.get.mockRejectedValue(notFound());
    renderAt();

    expect(await screen.findByText('Could not load report')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/shared/tok');
  });
});

test('never shows the raw backend "Not Found" (Arabic)', async () => {
  await i18n.changeLanguage('ar');
  publicApi.get.mockImplementation((url) => (url === '/shares/resolve/tok1'
    ? Promise.resolve(RESOLVED)
    : Promise.reject(notFound())));

  renderAt('tok1');

  await waitFor(() => expect(screen.getByText(i18n.t('reports:share.viewer.unavailableBody'))).toBeInTheDocument());
  expect(screen.queryByText('Not Found')).not.toBeInTheDocument();
});

test('still shows a structured, translatable app error when the backend provides an error_code', async () => {
  publicApi.get.mockImplementation(() => {
    const err = new Error('boom');
    err.response = { status: 400, data: { error_code: 'SOME_APP_ERROR', detail: 'Something specific went wrong' } };
    return Promise.reject(err);
  });

  renderAt('tok2');

  await waitFor(() => expect(screen.getByText('Something specific went wrong')).toBeInTheDocument());
});
