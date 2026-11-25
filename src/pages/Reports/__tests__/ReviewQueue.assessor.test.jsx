import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n';

const { auth } = vi.hoisted(() => ({ auth: { role: 'assessor' } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: auth.role } }) }));
vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(() => Promise.resolve({ data: [] })), post: vi.fn() },
  translateError: (e) => e?.message || 'error',
}));

import ReviewQueue from '../ReviewQueue';

// BUG-53: assessors get the Report Reviews page for their own candidates'
// developmental reports (the backend filters the queue).
describe('ReviewQueue for an assessor', () => {
  beforeEach(async () => { await i18n.changeLanguage('en'); });

  it('explains the assessor scope and shows the usual empty state', async () => {
    auth.role = 'assessor';
    render(<MemoryRouter><ReviewQueue /></MemoryRouter>);
    expect(await screen.findByText('Nothing waiting for review')).toBeInTheDocument();
    expect(screen.getByText(/Hiring-support reports are reviewed by governance/)).toBeInTheDocument();
  });

  it('keeps the governance subtitle for governance', async () => {
    auth.role = 'governance';
    render(<MemoryRouter><ReviewQueue /></MemoryRouter>);
    expect(await screen.findByText(/Reports held by the release gate/)).toBeInTheDocument();
  });

  it('shows the assessor subtitle in Arabic', async () => {
    auth.role = 'assessor';
    await i18n.changeLanguage('ar');
    render(<MemoryRouter><ReviewQueue /></MemoryRouter>);
    expect(await screen.findByText(/تقارير دعم التوظيف تراجعها الحوكمة/)).toBeInTheDocument();
    await i18n.changeLanguage('en');
  });
});
