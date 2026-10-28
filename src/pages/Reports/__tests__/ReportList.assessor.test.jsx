import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

const navigateSpy = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigateSpy };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'assessor', full_name: 'Assessor' } }) }));
vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn((url) => url === '/reports'
      ? Promise.resolve({ data: [
          { id: 'rC', session_id: 's2', subject_name: 'Omar Farouk', subject_email: 'omar@nw.co', audience_type: 'candidate', use_case: 'developmental', validity_state: 'VALID', generated_at: new Date().toISOString() },
        ] })
      : Promise.resolve({ data: [] })),
    post: vi.fn(),
  },
}));

import ReportList from '../ReportList';

describe('AssessorReports browse-all', () => {
  beforeEach(() => vi.clearAllMocks());

  // Plan Part 8a (Q1): assessors open the assessor report
  it('opens the assessor report even from a candidate-audience row', async () => {
    render(<MemoryRouter initialEntries={['/reports']}><ReportList /></MemoryRouter>);
    const row = await screen.findByText('Omar Farouk');
    fireEvent.click(row);
    await waitFor(() =>
      expect(navigateSpy).toHaveBeenCalledWith('/reports/s2/assessor'));
  });
});
