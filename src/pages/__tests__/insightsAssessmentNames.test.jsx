import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '@/i18n';
import CompareCandidates from '@/pages/Compare/CompareCandidates';

// One candidate with two assessments, plus a session whose form has no name.
const REPORTS = [
  { session_id: '4b3f2fcb-1111', subject_name: 'Nagham Essam', use_case: 'developmental' },
  { session_id: '4d632ceb-2222', subject_name: 'Nagham Essam', use_case: 'developmental' },
  { session_id: 'f13916b0-3333', subject_name: 'Test Candidate', use_case: 'developmental' },
];
const SESSIONS = [
  { id: '4b3f2fcb-1111', form_name: 'Auto: Product and Innovation Lead' },
  { id: '4d632ceb-2222', form_name: 'Senior Backend Engineer – Assessment' },
  { id: 'f13916b0-3333', form_name: null },
];

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));
vi.mock('@/lib/http', () => ({ translateError: (e) => e?.message || '', default: { get: getMock, post: vi.fn(() => Promise.resolve({})) } }));
vi.mock('@/api/sessionReport', async (importOriginal) => ({
  ...(await importOriginal()),
  getBestSessionReport: vi.fn(() => Promise.resolve({
    layer_b: { dimensions: [{ dimension_id: 'D1-CE', standardized_score: 70, output_state: 'reportable' }] },
  })),
}));

function mockApi({ sessionsFail = false } = {}) {
  getMock.mockImplementation((url) => {
    if (url === '/reports') return Promise.resolve({ data: REPORTS });
    if (url.startsWith('/sessions/admin/all')) {
      return sessionsFail ? Promise.reject(new Error('403')) : Promise.resolve({ data: SESSIONS });
    }
    return Promise.resolve({ data: null });
  });
}

const renderAt = (path, element) =>
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path={path} element={element} /></Routes></MemoryRouter>);

describe('Compare Candidates shows the assessment name', () => {
  beforeEach(async () => { getMock.mockReset(); await i18n.changeLanguage('en'); });

  it('on selection cards, chips and table headers', async () => {
    mockApi();
    renderAt('/compare', <CompareCandidates />);
    await screen.findByText('Auto: Product and Innovation Lead');
    const cards = screen.getAllByRole('button', { name: /Nagham Essam/ });
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByText('Auto: Product and Innovation Lead')).toBeInTheDocument();
    expect(within(cards[1]).getByText('Senior Backend Engineer – Assessment')).toBeInTheDocument();
    expect(within(cards[0]).getByText('#4B3F2FCB')).toBeInTheDocument();

    fireEvent.click(cards[0]);
    fireEvent.click(cards[1]);
    expect(cards[0]).toHaveAttribute('aria-pressed', 'true');

    const chips = within(screen.getByRole('list', { name: 'Selected candidates' })).getAllByRole('listitem');
    expect(within(chips[0]).getByText('Auto: Product and Innovation Lead')).toBeInTheDocument();
    expect(within(chips[1]).getByText('Senior Backend Engineer – Assessment')).toBeInTheDocument();

    const headers = (await screen.findAllByRole('columnheader')).slice(1);
    expect(within(headers[0]).getByText('Auto: Product and Innovation Lead')).toBeInTheDocument();
    expect(within(headers[1]).getByText('Senior Backend Engineer – Assessment')).toBeInTheDocument();
  });

  // Was covered through the Development Plan picker, removed in BUG-52.
  it('Arabic: the missing-name fallback is translated', async () => {
    await i18n.changeLanguage('ar');
    mockApi();
    renderAt('/compare', <CompareCandidates />);
    const missing = await screen.findByTestId('assessment-name-missing');
    expect(missing).toHaveTextContent('اسم التقييم غير متوفر');
    await i18n.changeLanguage('en');
  });
});

// The Cohort Analytics composite ranking was removed (BUG-23, PRD Key
// Decision #4: no single overall score), so it has no case here any more.
