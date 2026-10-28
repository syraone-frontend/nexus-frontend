import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n';

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));

vi.mock('@/lib/http', () => ({
  default: { get: getMock, post: vi.fn() },
  translateError: () => 'server said no',
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'candidate' } }) }));
vi.mock('@/store/toastStore', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { toast } from '@/store/toastStore';
import ReportViewer from '../ReportViewer';

const REPORT = {
  id: 'r1', session_id: 's1', subject_name: 'Sam', generated_at: '2026-07-27T10:00:00Z',
  layer_a: { title: 'Report', quality_metrics: {}, quality_thresholds: {} },
  layer_b: { dimensions: [] }, layer_c: { domain_summaries: [] }, layer_d: { facet_details: [] },
  layer_e: {}, narrative_blocks: [], disclaimers: [],
};

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
});

// F-24c: a failed PDF download was swallowed (`catch { // silent }`).
describe('ReportViewer PDF download', () => {
  it('tells the user when the PDF download fails', async () => {
    getMock.mockImplementation((url) => {
      if (url.endsWith('/pdf/domains')) return Promise.resolve({ data: { domains: [] } });
      if (url.endsWith('/pdf')) return Promise.reject(new Error('500'));
      return Promise.resolve({ data: REPORT });
    });
    render(
      <MemoryRouter initialEntries={['/reports/s1/candidate']}>
        <Routes><Route path="/reports/:sessionId/:audience" element={<ReportViewer />} /></Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /download pdf/i }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.error.mock.calls[0][0]).toContain('server said no');
  });

  // F-23: the per-domain menu closed only on mouse leave
  it('opens the per-domain menu as a menu and closes it with Escape', async () => {
    getMock.mockImplementation((url) => {
      if (url.endsWith('/pdf/domains')) return Promise.resolve({ data: { domains: [{ id: 'D1', label: 'Domain 1' }] } });
      return Promise.resolve({ data: REPORT });
    });
    render(
      <MemoryRouter initialEntries={['/reports/s1/candidate']}>
        <Routes><Route path="/reports/:sessionId/:audience" element={<ReportViewer />} /></Routes>
      </MemoryRouter>,
    );

    const trigger = await screen.findByRole('button', { name: /download pdf/i });
    await waitFor(() => expect(trigger).toHaveAttribute('aria-haspopup', 'menu'));
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/full report/i)).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByText(/full report/i)).not.toBeInTheDocument());
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});
