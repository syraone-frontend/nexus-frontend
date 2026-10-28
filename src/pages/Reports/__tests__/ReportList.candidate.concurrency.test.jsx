import { describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'candidate' } }) }));
vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn((url) => {
      if (url === '/sessions/my/sessions') {
        return Promise.resolve({ data: ['s1', 's2', 's3'].map((id) => ({ id, status: 'completed' })) });
      }
      // Per-session report lookups never answer: a sequential loop asks for one only
      return new Promise(() => {});
    }),
  },
  translateError: () => null,
}));

import api from '@/lib/http';
import ReportList from '../ReportList';

// F-13: the candidate list fetched each session's reports one after another.
describe('CandidateReports loading', () => {
  it('looks up the session reports concurrently', async () => {
    render(<MemoryRouter><ReportList /></MemoryRouter>);
    await waitFor(() =>
      expect(api.get.mock.calls.filter(([url]) => url.startsWith('/reports/session/'))).toHaveLength(3));
  });
});
