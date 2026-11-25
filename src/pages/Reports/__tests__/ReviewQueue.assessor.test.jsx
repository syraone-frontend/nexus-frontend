import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n';

const { auth, queue } = vi.hoisted(() => ({ auth: { role: 'assessor' }, queue: { items: [] } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: auth.role } }) }));
vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn((url) => Promise.resolve({ data: url === '/reports/review-queue' ? queue.items : [] })),
    post: vi.fn(),
  },
  translateError: (e) => e?.message || 'error',
}));

import ReviewQueue from '../ReviewQueue';

const entry = (sid, useCase, canDecide) => ({
  report_id: `r-${sid}`, report_ids: [`r-${sid}`], session_id: sid, audiences: ['admin', 'candidate'],
  use_case: useCase, validity_state: 'PASS_WITH_LIMITS', subject_name: `Cand ${sid}`,
  generated_at: '2026-11-25T10:00:00Z', trigger_codes: [],
  ...(canDecide === undefined ? {} : { can_decide: canDecide }),
});

// BUG-53 / BUG-55: assessors get Report Reviews for their own candidates; they
// see every held report but decide only developmental ones.
describe('ReviewQueue for an assessor', () => {
  beforeEach(async () => { queue.items = []; await i18n.changeLanguage('en'); });

  it('explains the assessor scope and shows the usual empty state', async () => {
    auth.role = 'assessor';
    render(<MemoryRouter><ReviewQueue /></MemoryRouter>);
    expect(await screen.findByText('Nothing waiting for review')).toBeInTheDocument();
    expect(screen.getByText(/hiring-support reports are decided by governance/)).toBeInTheDocument();
  });

  it('decides a developmental entry but only shows a hiring-support one as awaiting governance', async () => {
    auth.role = 'assessor';
    queue.items = [entry('dev1', 'developmental', true), entry('hire1', 'hiring_support_validated_blueprint', false)];
    render(<MemoryRouter><ReviewQueue /></MemoryRouter>);
    const rows = await screen.findAllByTestId('review-row');
    const dev = rows.find((r) => within(r).queryByText('Cand dev1'));
    const hire = rows.find((r) => within(r).queryByText('Cand hire1'));
    expect(within(dev).getByRole('button', { name: 'Approve and release' })).toBeInTheDocument();
    expect(within(dev).queryByTestId('awaiting-governance')).not.toBeInTheDocument();
    expect(within(hire).queryByRole('button', { name: 'Approve and release' })).not.toBeInTheDocument();
    expect(within(hire).queryByRole('textbox')).not.toBeInTheDocument();
    expect(within(hire).getByTestId('awaiting-governance')).toHaveTextContent('Awaiting governance decision');
    expect(within(hire).getByText('Open report')).toBeInTheDocument();
  });

  it('falls back to the use-case rule when can_decide is missing', async () => {
    auth.role = 'assessor';
    queue.items = [entry('hire2', 'hiring_support_validated_blueprint', undefined)];
    render(<MemoryRouter><ReviewQueue /></MemoryRouter>);
    expect(await screen.findByTestId('awaiting-governance')).toBeInTheDocument();
  });

  it('keeps the governance subtitle and actions for governance', async () => {
    auth.role = 'governance';
    queue.items = [entry('hire3', 'hiring_support_validated_blueprint', true)];
    render(<MemoryRouter><ReviewQueue /></MemoryRouter>);
    expect(await screen.findByText(/Reports held by the release gate/)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Approve and release' })).toBeInTheDocument();
  });

  it('shows the assessor subtitle and chip in Arabic', async () => {
    auth.role = 'assessor';
    queue.items = [entry('hire4', 'hiring_support_validated_blueprint', false)];
    await i18n.changeLanguage('ar');
    render(<MemoryRouter><ReviewQueue /></MemoryRouter>);
    expect(await screen.findByText(/تقارير دعم التوظيف فتقرر فيها الحوكمة/)).toBeInTheDocument();
    expect(await screen.findByText('بانتظار قرار الحوكمة')).toBeInTheDocument();
    await i18n.changeLanguage('en');
  });
});
