import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import CompareCandidates from '../CompareCandidates';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn((url) => {
  if (url === '/reports') return Promise.resolve({ data: [
    { session_id: 'aaaaaaaa1', subject_name: 'Omar Farouk', use_case: 'coaching' },
    { session_id: 'bbbbbbbb2', subject_name: 'Layla Hassan', use_case: 'developmental' },
  ] });
  return Promise.resolve({ data: {} });
}) } }));

// Stub getBestSessionReport so clicking a candidate doesn't blow up.
vi.mock('@/api/sessionReport', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    getBestSessionReport: vi.fn(() => Promise.resolve({})),
  };
});

function renderPage(entry = '/compare') {
  return render(<MemoryRouter initialEntries={[entry]}><CompareCandidates /></MemoryRouter>);
}

describe('CompareCandidates picker filtering', () => {
  beforeEach(() => vi.clearAllMocks());

  it('search narrows the candidate picker', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('Omar Farouk')).toBeInTheDocument());
    expect(screen.getByText('Layla Hassan')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/search by name/i), { target: { value: 'omar' } });
    await waitFor(() => expect(screen.queryByText('Layla Hassan')).not.toBeInTheDocument());
    expect(screen.getByText('Omar Farouk')).toBeInTheDocument();
  });

  it('still allows selecting a candidate (multiselect preserved)', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('Omar Farouk')).toBeInTheDocument());
    // Before selection: badge shows 0 / 5 selected
    expect(screen.getByText(/0 \/ 5 selected/i)).toBeInTheDocument();
    // Click the candidate button
    fireEvent.click(screen.getByText('Omar Farouk'));
    // After selection: badge increments to 1 / 5 selected, confirming max-5 logic is intact
    await waitFor(() => expect(screen.getByText(/1 \/ 5 selected/i)).toBeInTheDocument());
  });
});
