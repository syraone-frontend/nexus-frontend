import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import CompareCandidates from '../CompareCandidates';

// Two different sessions for people with the same name: the reported bug.
vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || '',
  default: {
    get: vi.fn((url) => {
      if (url === '/reports') return Promise.resolve({ data: [
        { session_id: '4b3f2fcb-1111', subject_name: 'Nagham Essam', use_case: 'developmental' },
        { session_id: '4d632ceb-2222', subject_name: 'Nagham Essam', use_case: 'developmental' },
      ] });
      return Promise.resolve({ data: {} });
    }),
  },
}));

vi.mock('@/api/sessionReport', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    getBestSessionReport: vi.fn(() => Promise.resolve({
      layer_b: { dimensions: [{ dimension_id: 'D1-CE', score: 70, output_state: 'reportable' }] },
    })),
  };
});

describe('CompareCandidates: telling candidates apart', () => {
  it('shows the full name and a distinct session ID everywhere a candidate appears', async () => {
    render(<MemoryRouter initialEntries={['/compare']}><CompareCandidates /></MemoryRouter>);

    const cards = await screen.findAllByRole('button', { name: /Nagham Essam/ });
    expect(cards).toHaveLength(2);
    // The ID is on each selection card, so the two can be told apart before selecting
    expect(within(cards[0]).getByText('#4B3F2FCB')).toBeInTheDocument();
    expect(within(cards[1]).getByText('#4D632CEB')).toBeInTheDocument();

    fireEvent.click(cards[0]);
    fireEvent.click(cards[1]);
    expect(cards[0]).toHaveAttribute('aria-pressed', 'true');

    // Table header: full name (not just "Nagham") plus each ID
    const headers = await screen.findAllByRole('columnheader');
    const candidateHeaders = headers.slice(1);
    expect(candidateHeaders).toHaveLength(2);
    expect(within(candidateHeaders[0]).getByText('Nagham Essam')).toBeInTheDocument();
    expect(within(candidateHeaders[0]).getByText('#4B3F2FCB')).toBeInTheDocument();
    expect(within(candidateHeaders[1]).getByText('#4D632CEB')).toBeInTheDocument();
    expect(screen.queryByText(/^Nagham$/)).not.toBeInTheDocument();
  });
});
