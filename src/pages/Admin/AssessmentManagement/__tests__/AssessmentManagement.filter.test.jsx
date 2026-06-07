import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import AssessmentManagement from '../AssessmentManagement';

vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn((url) => {
      if (url === '/sessions/admin/all') return Promise.resolve({ data: [
        { id: 'aaa11111', user_id: 'u1', status: 'completed', use_case: 'coaching', completion_ratio: 1, started_at: '2026-06-01T00:00:00Z' },
        { id: 'bbb22222', user_id: 'u2', status: 'in_progress', use_case: 'developmental', completion_ratio: 0.5, started_at: '2026-06-05T00:00:00Z' },
      ] });
      if (url === '/admin/users') return Promise.resolve({ data: [
        { id: 'u1', full_name: 'Layla Hassan', email: 'layla@acme.io' },
        { id: 'u2', full_name: 'Omar Farouk', email: 'omar@nw.co' },
      ] });
      return Promise.resolve({ data: [] });
    }),
    post: vi.fn(),
  },
}));

function renderPage(entry = '/admin/assessment-management') {
  return render(<MemoryRouter initialEntries={[entry]}><AssessmentManagement /></MemoryRouter>);
}

describe('AssessmentManagement filtering', () => {
  beforeEach(() => vi.clearAllMocks());
  it('narrows by status from URL', async () => {
    renderPage('/admin/assessment-management?status=completed');
    await waitFor(() => expect(screen.getByText('Layla Hassan')).toBeInTheDocument());
    expect(screen.queryByText('Omar Farouk')).not.toBeInTheDocument();
  });
  it('search narrows by name', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('Omar Farouk')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'layla' } });
    await waitFor(() => expect(screen.queryByText('Omar Farouk')).not.toBeInTheDocument());
  });
});
