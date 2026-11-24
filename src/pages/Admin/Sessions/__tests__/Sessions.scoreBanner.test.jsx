import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import Sessions from '../Sessions';
import api from '@/lib/http';

// Sessions reads the role to decide which row actions render
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'admin' } }) }));

vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.response?.data?.error_code || e?.message || 'error',
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn(), patch: vi.fn() },
}));

const SESSION = {
  id: 'sess-1',
  candidate_name: 'Jane',
  candidate_email: 'jane@x.com',
  use_case: 'developmental',
  status: 'completed',
  completion_ratio: 1,
  started_at: new Date().toISOString(),
};

function renderPage() {
  return render(<MemoryRouter initialEntries={['/admin/sessions']}><Sessions /></MemoryRouter>);
}

// NEXUS-30: Score and the report actions write to two different banners, but
// only the report actions cleared the shared error banner before running. A
// failed "View report" therefore left "Report generation failed" on screen
// while a *successful* Score rendered its own success banner underneath it —
// a successful scoring run presented as a report-generation failure.
describe('Sessions — Score must not inherit a stale error banner (NEXUS-30)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((url) => {
      if (url.startsWith('/sessions/admin/all')) return Promise.resolve({ data: [SESSION] });
      if (url.startsWith('/reports/session/')) return Promise.resolve({ data: [] });
      return Promise.resolve({ data: [] });
    });
  });

  it('clears a previous report error when scoring succeeds', async () => {
    // 1. a report action fails and leaves its message on screen
    api.post.mockImplementation((url) => {
      if (url.startsWith('/reports/generate/')) {
        return Promise.reject({ response: { status: 502, data: { error_code: 'REPORT_GENERATION_FAILED' } } });
      }
      if (url.startsWith('/scoring/trigger/')) return Promise.resolve({ data: { id: 'run-123' } });
      return Promise.reject(new Error('unexpected'));
    });

    renderPage();
    await screen.findByText('Jane');

    fireEvent.click(screen.getByRole('button', { name: /admin report/i }));
    await screen.findByText('REPORT_GENERATION_FAILED');

    // 2. now Score succeeds — the stale report error must be gone
    fireEvent.click(screen.getByRole('button', { name: /^score$/i }));

    await waitFor(() =>
      expect(screen.queryByText('REPORT_GENERATION_FAILED')).not.toBeInTheDocument());
  });

  it('clears a previous score success when a report action then fails', async () => {
    api.post.mockImplementation((url) => {
      if (url.startsWith('/scoring/trigger/')) return Promise.resolve({ data: { id: 'run-123' } });
      if (url.startsWith('/reports/generate/')) {
        return Promise.reject({ response: { status: 502, data: { error_code: 'REPORT_GENERATION_FAILED' } } });
      }
      return Promise.reject(new Error('unexpected'));
    });

    renderPage();
    await screen.findByText('Jane');

    fireEvent.click(screen.getByRole('button', { name: /^score$/i }));
    const success = await screen.findByText(/run-123|sess-1/i);
    expect(success).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /admin report/i }));
    await screen.findByText('REPORT_GENERATION_FAILED');

    // the two banners must never contradict each other
    await waitFor(() =>
      expect(screen.queryByText(/run-123/i)).not.toBeInTheDocument());
  });

  it('treats 409 from scoring as already scored, not an error (B6)', async () => {
    api.post.mockImplementation((url) => {
      if (url.startsWith('/scoring/trigger/')) {
        return Promise.reject({ response: { status: 409, data: { error_code: 'CONFLICT' } } });
      }
      return Promise.reject(new Error('unexpected'));
    });

    renderPage();
    await screen.findByText('Jane');
    fireEvent.click(screen.getByRole('button', { name: /^score$/i }));

    await screen.findByText(/already scored/i);
    expect(screen.queryByText('CONFLICT')).not.toBeInTheDocument();
  });
});
