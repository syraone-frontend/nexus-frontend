/**
 * Resume / Start is the card's primary action. It must render as a filled,
 * high-contrast button (theme-safe --nr-primary-* tokens, not `bg-primary`,
 * which is transparent under .deep-space) and still navigate to the session.
 * Secondary actions (View Report) keep their outline styling.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

const navigateSpy = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigateSpy };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'candidate' }, token: 't' }) }));
vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(() => Promise.resolve({ data: [
    { id: 'p1', status: 'paused', use_case: 'hiring', form_name: 'Paused Form', completion_ratio: 0.5, started_at: '2026-06-01T00:00:00Z' },
    { id: 'n1', status: 'not_started', use_case: 'developmental', form_name: 'New Form', completion_ratio: 0 },
    { id: 'c1', status: 'completed', use_case: 'developmental', form_name: 'Done Form', completion_ratio: 1, started_at: '2026-06-01T00:00:00Z' },
  ] })) },
}));

import CandidateDashboard from '../CandidateDashboard';

const renderPage = () => render(<MemoryRouter initialEntries={['/assessments']}><CandidateDashboard /></MemoryRouter>);

describe('CandidateDashboard Resume button', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders Resume as a filled high-contrast button and resumes the session', async () => {
    renderPage();
    const resume = await screen.findByRole('button', { name: 'Resume' });
    expect(resume.className).toContain('bg-[var(--nr-primary-dark)]');
    expect(resume.className).toContain('text-[var(--nr-on-primary)]');
    expect(resume.className).toMatch(/focus-visible:ring-\[var\(--nr-primary\)\]/);

    fireEvent.click(resume);
    await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith('/assessment/p1'));
  });

  it('styles Start the same way so primary actions are consistent', async () => {
    renderPage();
    const start = await screen.findByRole('button', { name: 'Start' });
    expect(start.className).toContain('bg-[var(--nr-primary-dark)]');
  });

  it('leaves View Report as a secondary outline action', async () => {
    renderPage();
    const view = await screen.findByRole('button', { name: 'View Report' });
    expect(view.className).not.toContain('--nr-primary-dark');
    fireEvent.click(view);
    await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith('/reports/c1/candidate'));
  });
});
