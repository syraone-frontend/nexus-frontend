/**
 * Compare Candidates — Assessment filter beside Use case.
 *
 * Options come from the assessment names joined onto /reports rows (via
 * /sessions/admin/all form_name), follow the Use case filter, and narrow the
 * picker to candidates who took that assessment. Combines with Use case;
 * clearing restores the full list; selection/compare still work.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import { buildAssessmentOptions, filterPicks, COMPARE_PICKER_DEFAULTS, PICKER_DEFAULTS } from '@/lib/pickerFilters';

const PRODUCT = 'Auto: Product and Innovation Lead';
const BACKEND = 'Senior Backend Engineer – Assessor Test';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn((url) => {
  if (url === '/reports') return Promise.resolve({ data: [
    { session_id: 's1-aaaaaa', subject_name: 'Nagham Essam', use_case: 'developmental' },
    { session_id: 's2-bbbbbb', subject_name: 'Test Candidate', use_case: 'developmental' },
    { session_id: 's3-cccccc', subject_name: 'Zahwa Sleem', use_case: 'developmental' },
    { session_id: 's4-dddddd', subject_name: 'Omar Farouk', use_case: 'onboarding' },
    { session_id: 's5-eeeeee', subject_name: 'No Name Yet', use_case: 'developmental' },
  ] });
  if (String(url).startsWith('/sessions/admin/all')) return Promise.resolve({ data: [
    { id: 's1-aaaaaa', form_name: PRODUCT },
    { id: 's2-bbbbbb', form_name: BACKEND },
    { id: 's3-cccccc', form_name: BACKEND },
    { id: 's4-dddddd', form_name: PRODUCT },
  ] });
  return Promise.resolve({ data: {} });
}) } }));

vi.mock('@/api/sessionReport', async (importOriginal) => ({
  ...(await importOriginal()),
  getBestSessionReport: vi.fn(() => Promise.resolve({})),
}));

import CompareCandidates from '../CompareCandidates';

const renderPage = (entry = '/compare') =>
  render(<MemoryRouter initialEntries={[entry]}><CompareCandidates /></MemoryRouter>);

const candidateNames = () =>
  screen.queryAllByRole('button', { pressed: false }).concat(screen.queryAllByRole('button', { pressed: true }))
    .map((b) => b.querySelector('bdi')?.textContent)
    .filter(Boolean)
    .sort();

async function openSelect(label) {
  const trigger = screen.getAllByRole('button', { expanded: false }).find((b) => b.textContent.startsWith(label));
  fireEvent.click(trigger);
  return screen.getByRole('listbox');
}

async function ready() {
  // Names are joined in asynchronously; wait until an assessment label renders.
  await waitFor(() => expect(screen.getAllByText(BACKEND).length).toBeGreaterThan(0));
}

describe('pickerFilters assessment helpers', () => {
  const rows = [
    { session_id: 'a', subject_name: 'A', use_case: 'x', assessment_name: 'Beta' },
    { session_id: 'b', subject_name: 'B', use_case: 'y', assessment_name: 'alpha' },
    { session_id: 'c', subject_name: 'C', use_case: 'x', assessment_name: 'Beta' },
    { session_id: 'd', subject_name: 'D', use_case: 'x' },
  ];

  it('lists distinct names sorted, keeping a stale selection visible', () => {
    expect(buildAssessmentOptions(rows).map((o) => o.value)).toEqual(['alpha', 'Beta']);
    expect(buildAssessmentOptions(rows, 'Gone').map((o) => o.value)).toEqual(['alpha', 'Beta', 'Gone']);
  });

  it('filters by assessment and combines with use case', () => {
    const v = { ...COMPARE_PICKER_DEFAULTS, assessment: 'Beta' };
    expect(filterPicks(rows, v).map((r) => r.session_id)).toEqual(['a', 'c']);
    expect(filterPicks(rows, { ...v, useCase: 'y' })).toEqual([]);
    expect(filterPicks(rows, { ...v, assessment: 'alpha', useCase: 'y' }).map((r) => r.session_id)).toEqual(['b']);
  });

  it('other pickers (no assessment key) are unaffected', () => {
    expect(filterPicks(rows, PICKER_DEFAULTS)).toHaveLength(4);
  });
});

describe('CompareCandidates Assessment filter', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows an Assessment dropdown populated with the available assessments', async () => {
    renderPage();
    await ready();
    const list = await openSelect('Assessment');
    const opts = within(list).getAllByRole('option').map((o) => o.textContent);
    expect(opts).toEqual(['Any assessment', PRODUCT, BACKEND]);
  });

  it('selecting an assessment shows only candidates who took it', async () => {
    renderPage();
    await ready();
    fireEvent.click(within(await openSelect('Assessment')).getByRole('option', { name: BACKEND }));
    await waitFor(() => expect(candidateNames()).toEqual(['Test Candidate', 'Zahwa Sleem']));
    expect(screen.getByText(/showing 2 of 5/i)).toBeInTheDocument();
  });

  it('combines with Use case, and options follow the Use case filter', async () => {
    renderPage('/compare?useCase=onboarding');
    await waitFor(() => expect(screen.getAllByText(PRODUCT).length).toBeGreaterThan(0));
    expect(candidateNames()).toEqual(['Omar Farouk']);
    const opts = within(await openSelect('Assessment')).getAllByRole('option').map((o) => o.textContent);
    expect(opts).toEqual(['Any assessment', PRODUCT]);
    fireEvent.click(screen.getByRole('option', { name: PRODUCT }));
    await waitFor(() => expect(candidateNames()).toEqual(['Omar Farouk']));
  });

  it('clearing the filter restores all candidates', async () => {
    renderPage(`/compare?assessment=${encodeURIComponent(PRODUCT)}`);
    await waitFor(() => expect(candidateNames()).toEqual(['Nagham Essam', 'Omar Farouk']));
    fireEvent.click(within(await openSelect('Assessment')).getByRole('option', { name: 'Any assessment' }));
    await waitFor(() => expect(candidateNames()).toHaveLength(5));
  });

  it('allows selecting two candidates from the same assessment to compare', async () => {
    renderPage(`/compare?assessment=${encodeURIComponent(BACKEND)}`);
    await waitFor(() => expect(candidateNames()).toEqual(['Test Candidate', 'Zahwa Sleem']));
    const compareBtn = screen.getByRole('button', { name: /compare selected/i });
    expect(compareBtn).toBeDisabled();
    fireEvent.click(screen.getByText('Test Candidate'));
    fireEvent.click(screen.getByText('Zahwa Sleem'));
    await waitFor(() => expect(screen.getByText(/2 \/ 5 selected/i)).toBeInTheDocument());
    await waitFor(() => expect(compareBtn).toBeEnabled());
  });
});
