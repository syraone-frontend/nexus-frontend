import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import i18n from '@/i18n';
import { SharedReportViewer } from '../ShareReport';
import api from '@/lib/http';

vi.mock('@/lib/http', () => ({
  default: { get: vi.fn() },
  translateError: (e) => e?.response?.data?.detail || e?.message || 'error',
}));

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('ar');
});

function renderAt(token) {
  return render(
    <MemoryRouter initialEntries={[`/shared/${token}`]}>
      <Routes>
        <Route path="/shared/:token" element={<SharedReportViewer />} />
      </Routes>
    </MemoryRouter>
  );
}

test('shows the translated fallback, not the raw backend "Not Found", when a share link points at an ungenerated report', async () => {
  api.get.mockImplementation((url) => {
    if (url.includes('/shares/resolve/')) {
      return Promise.resolve({ data: { session_id: 's1', audience: 'hiring_manager' } });
    }
    if (url.startsWith('/reports/')) {
      const err = new Error('Request failed with status code 404');
      err.response = { status: 404, data: { detail: 'Not Found' } };
      return Promise.reject(err);
    }
    return Promise.reject(new Error(`unexpected url ${url}`));
  });

  renderAt('tok1');

  await waitFor(() => expect(screen.getByText('تعذّر تحميل التقرير المُشارَك.')).toBeInTheDocument());
  expect(screen.queryByText('Not Found')).not.toBeInTheDocument();
});

test('still shows a structured, translatable app error when the backend provides an error_code', async () => {
  api.get.mockImplementation((url) => {
    if (url.includes('/shares/resolve/')) {
      const err = new Error('boom');
      err.response = { status: 400, data: { error_code: 'SOME_APP_ERROR', detail: 'Something specific went wrong' } };
      return Promise.reject(err);
    }
    return Promise.reject(new Error(`unexpected url ${url}`));
  });

  renderAt('tok2');

  await waitFor(() => expect(screen.getByText('Something specific went wrong')).toBeInTheDocument());
});
