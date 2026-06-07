import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import InterviewGuide from '../InterviewGuide';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: [
  { session_id: 'aaaaaaaa1', subject_name: 'Omar Farouk', use_case: 'coaching' },
  { session_id: 'bbbbbbbb2', subject_name: 'Layla Hassan', use_case: 'developmental' },
] })) } }));

function renderPicker(entry = '/interview-guide') {
  return render(<MemoryRouter initialEntries={[entry]}><InterviewGuide /></MemoryRouter>);
}

describe('InterviewGuide picker filtering', () => {
  beforeEach(() => vi.clearAllMocks());
  it('shows both candidates, then narrows by search', async () => {
    renderPicker();
    await waitFor(() => expect(screen.getByText('Omar Farouk')).toBeInTheDocument());
    expect(screen.getByText('Layla Hassan')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'omar' } });
    await waitFor(() => expect(screen.queryByText('Layla Hassan')).not.toBeInTheDocument());
    expect(screen.getByText('Omar Farouk')).toBeInTheDocument();
  });
});
