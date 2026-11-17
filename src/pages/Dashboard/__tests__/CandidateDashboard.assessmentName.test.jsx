/**
 * My Assessments cards are titled with the assessment's own name, never the
 * use case, so two assessments under the same use case are distinguishable.
 * A session with no name shows a placeholder (still not the use case), and
 * navigation is unchanged.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import { sessionAssessmentName } from '@/lib/sessionAssessmentName';

const navigateSpy = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigateSpy };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'candidate' }, token: 't' }) }));
vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(() => Promise.resolve({ data: [
    { id: 'p1', status: 'paused', use_case: 'hiring_support_validated_blueprint', form_name: 'Senior QA Engineer Assessment', completion_ratio: 1, started_at: '2026-11-02T09:23:00Z' },
    { id: 'c1', status: 'completed', use_case: 'developmental', form_name: 'Leadership Readiness', completion_ratio: 1, started_at: '2026-10-27T13:24:00Z' },
    { id: 'n1', status: 'not_started', use_case: 'developmental', form_name: 'Civil Engineering Core Skills', completion_ratio: 0 },
    { id: 'x1', status: 'in_progress', use_case: 'hiring_support_validated_blueprint', form_name: '   ', completion_ratio: 0.2 },
  ] })) },
}));

import CandidateDashboard from '../CandidateDashboard';

const renderPage = () => render(<MemoryRouter initialEntries={['/assessments']}><CandidateDashboard /></MemoryRouter>);
const titles = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);

describe('sessionAssessmentName', () => {
  it('prefers assessment_name, then form_name and other title fields', () => {
    expect(sessionAssessmentName({ assessment_name: 'A', form_name: 'B' })).toBe('A');
    expect(sessionAssessmentName({ form_name: '  B  ' })).toBe('B');
    expect(sessionAssessmentName({ blueprint_title: 'C' })).toBe('C');
    expect(sessionAssessmentName({ role_title: 'D' })).toBe('D');
  });

  it('never falls back to the use case', () => {
    expect(sessionAssessmentName({ use_case: 'hiring' })).toBeNull();
    expect(sessionAssessmentName({ form_name: '', use_case: 'hiring' })).toBeNull();
    expect(sessionAssessmentName(null)).toBeNull();
  });
});

describe('CandidateDashboard card titles', () => {
  beforeEach(() => vi.clearAllMocks());

  it('titles every card with its assessment name across statuses', async () => {
    renderPage();
    await screen.findByText('Senior QA Engineer Assessment');
    expect(titles()).toEqual([
      'Senior QA Engineer Assessment',
      'Leadership Readiness',
      'Civil Engineering Core Skills',
      'Assessment name unavailable',
    ]);
  });

  it('distinguishes assessments that share a use case and never titles by use case', async () => {
    renderPage();
    await screen.findByText('Leadership Readiness');
    expect(screen.getByText('Civil Engineering Core Skills')).toBeInTheDocument();
    expect(titles()).not.toContain('Development');
    expect(titles()).not.toContain('Hiring');
  });

  it('keeps the use case as secondary card info', async () => {
    renderPage();
    await screen.findByText('Leadership Readiness');
    expect(screen.getAllByText('Hiring').length).toBeGreaterThan(0);
  });

  it('keeps navigation unchanged', async () => {
    renderPage();
    await screen.findByText('Senior QA Engineer Assessment');
    fireEvent.click(screen.getAllByRole('button', { name: 'Resume' })[0]);
    await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith('/assessment/p1'));
    fireEvent.click(screen.getByRole('button', { name: 'View Report' }));
    expect(navigateSpy).toHaveBeenCalledWith('/reports/c1/candidate');
  });
});
