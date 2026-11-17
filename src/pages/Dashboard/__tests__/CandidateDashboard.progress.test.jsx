/**
 * The card's progress bar fill must match the displayed percentage for every
 * status, and use a theme-safe colour (`bg-primary` is transparent under the
 * dark .deep-space theme, which left the bar visually empty).
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'candidate' }, token: 't' }) }));
vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(() => Promise.resolve({ data: [
    { id: 'n1', status: 'not_started', use_case: 'developmental', form_name: 'Not Started Form', completion_ratio: 0 },
    { id: 'p1', status: 'paused', use_case: 'developmental', form_name: 'Paused Form', completion_ratio: 0.5, started_at: '2026-11-02T09:23:00Z' },
    { id: 'c1', status: 'completed', use_case: 'developmental', form_name: 'Completed Form', completion_ratio: 1, started_at: '2026-10-27T13:24:00Z' },
    { id: 'm1', status: 'in_progress', use_case: 'developmental', form_name: 'Modules Form', modules_completed: 1, total_modules: 4, started_at: '2026-10-27T13:24:00Z' },
    { id: 'o1', status: 'in_progress', use_case: 'developmental', form_name: 'Overflow Form', completion_ratio: 1.4, started_at: '2026-10-27T13:24:00Z' },
    { id: 'b1', status: 'in_progress', use_case: 'developmental', form_name: 'Bad Form', completion_ratio: 'oops', started_at: '2026-10-27T13:24:00Z' },
  ] })) },
}));

import CandidateDashboard from '../CandidateDashboard';

async function barFor(title) {
  const heading = await screen.findByText(title);
  const card = heading.closest('[data-slot="card"]') || heading.closest('div.grid > *');
  return card.querySelector('[role="progressbar"]');
}

describe('CandidateDashboard progress bar', () => {
  it.each([
    ['Not Started Form', 0],
    ['Paused Form', 50],
    ['Completed Form', 100],
    ['Modules Form', 25],
    ['Overflow Form', 100],
    ['Bad Form', 0],
  ])('%s fills to %i%% and matches its label', async (title, pct) => {
    render(<MemoryRouter initialEntries={['/assessments']}><CandidateDashboard /></MemoryRouter>);
    const bar = await barFor(title);
    expect(bar).toHaveAttribute('aria-valuenow', String(pct));
    const fill = bar.querySelector('[data-testid="progress-fill"]');
    expect(fill.style.width).toBe(`${pct}%`);
    expect(bar.parentElement).toHaveTextContent(`${pct}%`);
  });

  it('uses a theme-safe fill colour rather than bg-primary', async () => {
    render(<MemoryRouter initialEntries={['/assessments']}><CandidateDashboard /></MemoryRouter>);
    const fill = (await barFor('Paused Form')).querySelector('[data-testid="progress-fill"]');
    expect(fill.className).toContain('bg-[var(--nr-primary-dark)]');
    expect(fill.className).not.toMatch(/(^|\s)bg-primary(\s|$)/);
  });
});
