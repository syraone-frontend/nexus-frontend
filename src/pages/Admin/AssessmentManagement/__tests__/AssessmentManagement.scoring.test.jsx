import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import api from '@/lib/http';
import { toast } from '@/store/toastStore';
import AssessmentManagement from '../AssessmentManagement';

vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.response?.data?.error_code || 'error',
  default: { get: vi.fn(), post: vi.fn() },
}));
vi.mock('@/api/users', () => ({
  listUsers: () => Promise.resolve([{ id: 'u1', full_name: 'Layla Hassan', email: 'layla@acme.io' }]),
}));

const SESSION = { id: 'aaa11111', user_id: 'u1', status: 'completed', use_case: 'coaching', completion_ratio: 1, started_at: '2026-06-01T00:00:00Z' };

function renderPage() {
  return render(<MemoryRouter initialEntries={['/admin/assessment-management']}><AssessmentManagement /></MemoryRouter>);
}

async function openScoreButton() {
  renderPage();
  fireEvent.click(await screen.findByText('Layla Hassan'));
  return screen.findByRole('button', { name: /score & generate/i });
}

describe('AssessmentManagement — Score & generate (B6)', () => {
  let reportCalls;
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(toast, 'error');
    reportCalls = 0;
    api.get.mockImplementation((url) => {
      if (url === '/sessions/admin/all') return Promise.resolve({ data: [SESSION] });
      if (url.startsWith('/reports/session/')) {
        reportCalls += 1;
        return Promise.resolve({ data: reportCalls > 1 ? [{ id: 'r1', audience_type: 'admin' }] : [] });
      }
      return Promise.resolve({ data: [] });
    });
  });

  it('still generates reports when scoring answers 409 (already scored)', async () => {
    api.post.mockImplementation((url) => {
      if (url.startsWith('/scoring/trigger/')) return Promise.reject({ response: { status: 409, data: { error_code: 'CONFLICT' } } });
      if (url.startsWith('/reports/generate/')) return Promise.resolve({ data: { reports: [{ audience: 'admin', ok: true }, { audience: 'candidate', ok: true }] } });
      return Promise.reject(new Error('unexpected'));
    });
    fireEvent.click(await openScoreButton());
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(expect.stringMatching(/^\/reports\/generate\/aaa11111/)));
    await screen.findByText(/admin report/i);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('shows an error when report generation fails with 502', async () => {
    api.post.mockImplementation((url) => {
      if (url.startsWith('/scoring/trigger/')) return Promise.reject({ response: { status: 409, data: { error_code: 'CONFLICT' } } });
      return Promise.reject({ response: { status: 502, data: { error_code: 'REPORT_GENERATION_FAILED' } } });
    });
    fireEvent.click(await openScoreButton());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('REPORT_GENERATION_FAILED'));
  });

  it('reports per-audience failures', async () => {
    api.post.mockImplementation((url) => {
      if (url.startsWith('/scoring/trigger/')) return Promise.resolve({ data: { id: 'run-1' } });
      return Promise.resolve({ data: { reports: [{ audience: 'admin', ok: true }, { audience: 'candidate', ok: false, error_code: 'X' }] } });
    });
    fireEvent.click(await openScoreButton());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('candidate')));
  });

  it('does not generate when scoring fails for another reason', async () => {
    api.post.mockImplementation((url) => {
      if (url.startsWith('/scoring/trigger/')) return Promise.reject({ response: { status: 400, data: { error_code: 'CONSENT_REQUIRED' } } });
      return Promise.resolve({ data: { reports: [] } });
    });
    fireEvent.click(await openScoreButton());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('CONSENT_REQUIRED'));
    expect(api.post).not.toHaveBeenCalledWith(expect.stringMatching(/^\/reports\/generate/));
  });
});
