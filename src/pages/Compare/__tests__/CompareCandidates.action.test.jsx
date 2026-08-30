import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import CompareCandidates from '../CompareCandidates';

vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || '',
  default: {
    get: vi.fn((url) => {
      if (url === '/reports') return Promise.resolve({ data: [
        { session_id: 'aaaaaaaa1', subject_name: 'Omar Farouk', use_case: 'coaching' },
        { session_id: 'bbbbbbbb2', subject_name: 'Layla Hassan', use_case: 'coaching' },
      ] });
      return Promise.resolve({ data: {} });
    }),
  },
}));

// Reports with no MEASURED dimensions — the state the reporter hit.
vi.mock('@/api/sessionReport', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, getBestSessionReport: vi.fn(() => Promise.resolve({ layer_b: { dimensions: [] } })) };
});

function renderPage() {
  return render(<MemoryRouter initialEntries={['/compare']}><CompareCandidates /></MemoryRouter>);
}

describe('CompareCandidates — comparison action', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows a compare action that is disabled until two are selected', async () => {
    renderPage();
    const btn = await screen.findByRole('button', { name: /compare selected/i });
    expect(btn).toBeDisabled();
  });

  it('enables the action once two candidates are selected', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('Omar Farouk'));
    fireEvent.click(await screen.findByText('Layla Hassan'));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /compare selected/i })).toBeEnabled();
    });
  });

  it('explains when the selected reports have nothing comparable', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('Omar Farouk'));
    fireEvent.click(await screen.findByText('Layla Hassan'));
    expect(await screen.findByText(/no measured dimensions in common/i)).toBeInTheDocument();
  });
});
