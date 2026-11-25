import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import i18n from '@/i18n';

vi.mock('@/lib/http', () => ({
  default: { get: vi.fn() },
  translateError: (err) => err?.response?.data?.detail || 'error',
}));

import api from '@/lib/http';
import SessionContexts from '../SessionContexts';
import { completenessPct } from '@/api/contexts';

const CTX = {
  id: 'c1', session_id: 's1', context_name: 'Senior PM - Platform', job_family: 'Product', job_level: 'Senior Manager',
  leadership_scope: 2, ambiguity_level: 4, decision_stakes: 5, time_pressure: 3, regulatory_constraint: 1,
  autonomy_level: 4, stakeholder_complexity: 5, interdependence_level: 3, innovation_demand: 4,
  execution_precision_demand: 3, customer_exposure: 2, conflict_load: 3, change_velocity: 4, failure_cost: 5,
  success_profile_notes: 'Ships with clarity', completeness_score: 0.86, created_at: '2026-11-01T10:00:00Z',
};
const OLDER = { ...CTX, id: 'c0', context_name: 'Older context', created_at: '2026-10-01T10:00:00Z' };

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockImplementation((url) => {
    if (url === '/contexts/session/s1') return Promise.resolve({ data: [CTX, OLDER] });
    if (url === '/contexts/c1') return Promise.resolve({ data: CTX });
    return Promise.reject({ response: { status: 404, data: { detail: 'This context form could not be found.' } } });
  });
});

describe('completenessPct', () => {
  it('turns a 0..1 fraction into a clamped whole percent', () => {
    expect(completenessPct(0.864)).toBe(86);
    expect(completenessPct(1)).toBe(100);
    expect(completenessPct(null)).toBe(0);
    expect(completenessPct(3)).toBe(100);
  });
});

describe('SessionContexts', () => {
  it('lists contexts newest first and marks the one in use', async () => {
    render(<SessionContexts sessionId="s1" />);
    expect(await screen.findByText('Senior PM - Platform')).toBeInTheDocument();
    expect(screen.getByText('Older context')).toBeInTheDocument();
    expect(screen.getAllByText('In use')).toHaveLength(1);
    expect(screen.getAllByText('Completeness 86%')).toHaveLength(2);
  });

  it('loads one context\'s details on demand', async () => {
    render(<SessionContexts sessionId="s1" />);
    const [first] = await screen.findAllByRole('button', { name: 'View details' });
    fireEvent.click(first);
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/contexts/c1'));
    expect(await screen.findByText('Ships with clarity')).toBeInTheDocument();
    expect(screen.getByText('Failure Cost')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide details' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows the server error when a context cannot be opened', async () => {
    render(<SessionContexts sessionId="s1" />);
    const buttons = await screen.findAllByRole('button', { name: 'View details' });
    fireEvent.click(buttons[1]);
    expect(await screen.findByText('This context form could not be found.')).toBeInTheDocument();
  });

  it('shows an empty state', async () => {
    api.get.mockResolvedValue({ data: [] });
    render(<SessionContexts sessionId="s1" />);
    expect(await screen.findByText('No context form has been recorded for this session.')).toBeInTheDocument();
  });

  it('renders in Arabic', async () => {
    await i18n.changeLanguage('ar');
    try {
      render(<SessionContexts sessionId="s1" />);
      expect(await screen.findByText('سياقات الدور')).toBeInTheDocument();
      expect(await screen.findByText('قيد الاستخدام')).toBeInTheDocument();
    } finally {
      await i18n.changeLanguage('en');
    }
  });
});
