import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '@/i18n';

vi.mock('@/lib/http', () => {
  const put = vi.fn();
  const get = vi.fn();
  return {
    default: { get, put, post: vi.fn() },
    translateError: (e) => e?.response?.data?.detail || e?.message || '',
  };
});

import api from '@/lib/http';
import AssessmentShell from '../AssessmentShell';

function renderShell() {
  return render(
    <MemoryRouter initialEntries={['/assessment/sess-1']}>
      <Routes>
        <Route path="/assessment/:sessionId" element={<AssessmentShell />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');

  // A paused session whose consent is already given — the reported scenario.
  api.get.mockImplementation((url) => {
    if (url.includes('/progress')) {
      return Promise.resolve({ data: { status: 'paused', consent_given: true } });
    }
    if (url.includes('/next-module')) {
      return Promise.resolve({ data: { items: [], module: 'D1', module_index: 0, total_modules: 1 } });
    }
    return Promise.resolve({ data: {} });
  });

  // The session is already active server-side (resumed in another tab, or by a
  // previous loadModule whose result was never written back to local state), so
  // resume rejects exactly as the API does.
  api.put.mockImplementation((url) => {
    if (url.includes('/resume')) {
      return Promise.reject({ response: { data: { detail: 'Can only resume paused sessions' } } });
    }
    return Promise.resolve({ data: {} });
  });
});

afterEach(async () => { await i18n.changeLanguage('en'); });

describe('AssessmentShell — reopening a paused session', () => {
  it('does not replace the assessment with an error when resume is redundant', async () => {
    renderShell();

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/sessions/sess-1/resume');
    });

    // A redundant resume must not take over the screen — the session is already
    // active, so the candidate should simply continue.
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/sessions/sess-1/next-module');
    });
    expect(screen.queryByText(/Can only resume paused sessions/i)).not.toBeInTheDocument();
  });
});
