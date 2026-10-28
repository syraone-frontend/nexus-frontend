import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '@/i18n';

vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
  translateError: (e) => e?.response?.data?.detail || null,
}));

import api from '@/lib/http';
import ShareReport from '../ShareReport';

const SHARE = { id: 'sh1', token: 'tok1', audience: 'hiring_manager', is_active: true, expires_at: null };

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/share" element={<ShareReport />} />
        <Route path="/share/:sessionId" element={<ShareReport />} />
      </Routes>
    </MemoryRouter>,
  );
}

const originalClipboard = navigator.clipboard;

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
  api.get.mockImplementation((url) => Promise.resolve({ data: url.startsWith('/shares/session/') ? [SHARE] : [] }));
});

afterEach(() => {
  Object.defineProperty(navigator, 'clipboard', { value: originalClipboard, configurable: true });
});

// F-12: generate/revoke errors were stored but never shown, an empty report
// list said "Loading…" forever, and Copy threw on plain-HTTP origins.
describe('ShareReport management page', () => {
  it('shows the error when generating a link fails', async () => {
    api.post.mockRejectedValue({ response: { status: 403, data: { detail: 'Not allowed to share' } } });
    renderAt('/share/s1');

    fireEvent.click(await screen.findByRole('button', { name: /generate/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Not allowed to share');
  });

  it('shows an empty state instead of loading when there are no reports', async () => {
    renderAt('/share');
    expect(await screen.findByText(i18n.t('reports:share.empty'))).toBeInTheDocument();
    expect(screen.queryByText(i18n.t('reports:share.loading'))).not.toBeInTheDocument();
  });

  it('explains a failed copy when the clipboard API is unavailable', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    renderAt('/share/s1');

    fireEvent.click(await screen.findByRole('button', { name: /^copy$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('reports:share.errors.copy'));
  });

  // Plan Part 8a (Q2): a link must never expose the admin report.
  it('does not offer the admin audience', async () => {
    renderAt('/share/s1');
    await screen.findByRole('button', { name: /generate/i });
    expect(screen.queryByRole('button', { name: /^admin$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /hiring manager/i })).toBeInTheDocument();
  });
});
