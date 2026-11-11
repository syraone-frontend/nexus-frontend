import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '@/i18n';
import DevelopmentPlan from '@/pages/DevPlan/DevelopmentPlan';
import InterviewGuide from '@/pages/InterviewGuide/InterviewGuide';
import CompareCandidates from '@/pages/Compare/CompareCandidates';
import CohortAnalytics from '@/pages/Cohort/CohortAnalytics';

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

const PICKERS = [
  ['Development Plan', '/dev-plan', <DevelopmentPlan key="dp" />],
  ['Interview Guide', '/interview-guide', <InterviewGuide key="ig" />],
];

describe('Insights pickers show "Candidate – Assessment"', () => {
  beforeEach(async () => { getMock.mockReset(); await i18n.changeLanguage('en'); });
  afterEach(async () => { await i18n.changeLanguage('en'); });

  it.each(PICKERS)('%s: same candidate, two assessments are distinguishable; ID kept', async (_n, path, el) => {
    mockApi();
    renderAt(path, el);
    const a = await screen.findByText('Auto: Product and Innovation Lead');
    const b = screen.getByText('Senior Backend Engineer – Assessment');
    const cardA = a.closest('a');
    const cardB = b.closest('a');
    expect(cardA).not.toBe(cardB);
    expect(within(cardA).getByText('Nagham Essam')).toBeInTheDocument();
    expect(within(cardB).getByText('Nagham Essam')).toBeInTheDocument();
    expect(cardA).toHaveTextContent('4b3f2fcb');
    expect(cardB).toHaveTextContent('4d632ceb');
    // Missing name: placeholder, never the candidate name or ID substituted in.
    const missing = within(screen.getByText('Test Candidate').closest('a')).getByTestId('assessment-name-missing');
    expect(missing).toHaveTextContent('Assessment name unavailable');
  });

  it.each(PICKERS)('%s: search also matches the assessment name', async (_n, path, el) => {
    mockApi();
    renderAt(path, el);
    await screen.findByText('Auto: Product and Innovation Lead');
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'backend' } });
    await waitFor(() => expect(screen.queryByText('Auto: Product and Innovation Lead')).toBeNull());
    expect(screen.getByText('Senior Backend Engineer – Assessment')).toBeInTheDocument();
  });

  it.each(PICKERS)('%s: sessions lookup failing still lists candidates with the fallback', async (_n, path, el) => {
    mockApi({ sessionsFail: true });
    renderAt(path, el);
    expect(await screen.findAllByText('Nagham Essam')).toHaveLength(2);
    await waitFor(() => expect(screen.getAllByTestId('assessment-name-missing')).toHaveLength(3));
  });

  it('Arabic: fallback is translated', async () => {
    await i18n.changeLanguage('ar');
    mockApi();
    renderAt('/dev-plan', <DevelopmentPlan />);
    const missing = await screen.findByTestId('assessment-name-missing');
    expect(missing).toHaveTextContent('اسم التقييم غير متوفر');
  });
});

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
});

describe('Cohort Analytics ranking shows the assessment name', () => {
  beforeEach(async () => { getMock.mockReset(); await i18n.changeLanguage('en'); });

  it('lists each candidate-assessment record with its assessment and ID', async () => {
    mockApi();
    renderAt('/cohort', <CohortAnalytics />);
    const ranking = await screen.findByRole('region', { name: /composite ranking/i });
    await within(ranking).findByText('Auto: Product and Innovation Lead');
    const rowA = within(ranking).getByText('Auto: Product and Innovation Lead').closest('tr');
    const rowB = within(ranking).getByText('Senior Backend Engineer – Assessment').closest('tr');
    expect(rowA).not.toBe(rowB);
    expect(within(rowA).getByText('#4B3F2FCB')).toBeInTheDocument();
    expect(within(rowB).getByText('#4D632CEB')).toBeInTheDocument();
    const rowC = within(ranking).getByText('Test Candidate').closest('tr');
    expect(within(rowC).getByTestId('assessment-name-missing')).toBeInTheDocument();
  });
});
