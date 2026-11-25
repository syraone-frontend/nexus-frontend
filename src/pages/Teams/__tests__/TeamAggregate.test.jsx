import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n';

const auth = vi.hoisted(() => ({ user: { id: 'u1', role: 'admin' } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(), post: vi.fn() },
  translateError: (err) => err?.response?.data?.detail || 'error',
}));

import api from '@/lib/http';
import TeamAggregate from '../TeamAggregate';
import { visibleAggregate, MIN_AGGREGATE_GROUP } from '../teamVisibility';

const dim = (id, mean, n, extra = {}) => ({ dimension_id: id, name: id, domain_id: id.split('-')[0], mean, min: mean - 10, max: mean + 10, stddev: 5, n, spread: 20, ...extra });

const AGG = {
  team_name: 'Ad-hoc team (6 members)',
  team_composite: 63.4,
  reports_found: 6,
  member_count: 6,
  dimensions: [dim('D1-CE', 70, 6), dim('D2-AR', 50, 6), dim('D3-AD', 60, 2)],
  strengths: [dim('D1-CE', 70, 6)],
  gaps: [dim('D2-AR', 50, 6)],
  complementary: [dim('D3-AD', 60, 2, { spread: 30, max: 80 })],
};

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => {
  vi.clearAllMocks();
  auth.user = { id: 'u1', role: 'admin' };
  api.get.mockResolvedValue({ data: { users: [
    { id: 'c1', role: 'candidate', full_name: 'Lina Haddad', email: 'lina@x.co' },
    { id: 'c2', role: 'candidate', full_name: 'Omar Farouk', email: 'omar@x.co' },
    { id: 'a1', role: 'admin', full_name: 'Admin Person', email: 'admin@x.co' },
  ], pages: 1 } });
  api.post.mockResolvedValue({ data: AGG });
});

describe('visibleAggregate', () => {
  it('shows everything except a composite to admins', () => {
    const v = visibleAggregate(AGG, 'admin');
    expect(v.dimensions).toHaveLength(3);
    expect(v.showRange).toBe(true);
    expect(v.complementary).toHaveLength(1);
    expect(v).not.toHaveProperty('team_composite');
  });

  it('gives analytics aggregates only', () => {
    const v = visibleAggregate(AGG, 'analytics');
    expect(v.dimensions.map((d) => d.dimension_id)).toEqual(['D1-CE', 'D2-AR']);
    expect(v.showRange).toBe(false);
    expect(v.showComplementary).toBe(false);
    expect(v.complementary).toEqual([]);
  });

  it('suppresses the whole profile for analytics below the minimum group', () => {
    expect(visibleAggregate({ ...AGG, reports_found: MIN_AGGREGATE_GROUP - 1 }, 'analytics'))
      .toEqual({ suppressed: true, reports_found: MIN_AGGREGATE_GROUP - 1 });
    expect(visibleAggregate({ ...AGG, reports_found: 1 }, 'admin').suppressed).toBe(false);
  });
});

describe('TeamAggregate page', () => {
  it('lets an admin pick candidates and never shows the composite', async () => {
    render(<MemoryRouter><TeamAggregate /></MemoryRouter>);
    fireEvent.click(await screen.findByLabelText(/Lina Haddad/));
    fireEvent.click(screen.getByLabelText(/Omar Farouk/));
    expect(screen.queryByText('Admin Person')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Team name'), { target: { value: 'Squad' } });
    fireEvent.click(screen.getByRole('button', { name: 'Build team view' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/teams/aggregate', { user_ids: ['c1', 'c2'], team_name: 'Squad' }));
    expect(await screen.findByText('Team profile · Squad')).toBeInTheDocument();
    expect(screen.getByText('Based on 6 assessment reports')).toBeInTheDocument();
    expect(screen.getAllByText('Conscientious Execution').length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toContain('63.4');
    expect(document.body.textContent).not.toContain('Ad-hoc team');
  });

  it('blocks analytics from aggregating fewer than the minimum group', async () => {
    auth.user = { id: 'an', role: 'analytics' };
    render(<MemoryRouter><TeamAggregate /></MemoryRouter>);
    expect(api.get).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Member user IDs'), { target: { value: 'a, b, c' } });
    fireEvent.click(screen.getByRole('button', { name: 'Build team view' }));
    expect(await screen.findByText(`Select at least ${MIN_AGGREGATE_GROUP} members.`)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows analytics no per-member range and no complementary section', async () => {
    auth.user = { id: 'an', role: 'analytics' };
    render(<MemoryRouter><TeamAggregate /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Member user IDs'), { target: { value: 'a b c d e f' } });
    fireEvent.click(screen.getByRole('button', { name: 'Build team view' }));
    expect(await screen.findByText('By dimension')).toBeInTheDocument();
    expect(screen.queryByText('Range')).not.toBeInTheDocument();
    expect(screen.queryByText('Complementary coverage')).not.toBeInTheDocument();
    expect(screen.queryByText('60–80')).not.toBeInTheDocument();
  });

  it('holds managers to the same aggregate-only view (admin-report data)', async () => {
    expect(visibleAggregate({ ...AGG, reports_found: 1 }, 'manager').suppressed).toBe(true);
    auth.user = { id: 'm', role: 'manager' };
    render(<MemoryRouter><TeamAggregate /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Member user IDs'), { target: { value: 'one-person' } });
    fireEvent.click(screen.getByRole('button', { name: 'Build team view' }));
    expect(await screen.findByText(`Select at least ${MIN_AGGREGATE_GROUP} members.`)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('suppresses the profile when too few reports come back', async () => {
    api.post.mockResolvedValue({ data: { ...AGG, reports_found: 2 } });
    auth.user = { id: 'an', role: 'analytics' };
    render(<MemoryRouter><TeamAggregate /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Member user IDs'), { target: { value: 'a b c d e' } });
    fireEvent.click(screen.getByRole('button', { name: 'Build team view' }));
    expect(await screen.findByText(/Too few assessment reports/)).toBeInTheDocument();
    expect(screen.queryByText('By dimension')).not.toBeInTheDocument();
  });

  it('shows the server error', async () => {
    api.post.mockRejectedValue({ response: { status: 400, data: { detail: 'Select at least one team member before aggregating.' } } });
    auth.user = { id: 'm', role: 'manager' };
    render(<MemoryRouter><TeamAggregate /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Member user IDs'), { target: { value: 'a b c d e' } });
    fireEvent.click(screen.getByRole('button', { name: 'Build team view' }));
    expect(await screen.findByText('Select at least one team member before aggregating.')).toBeInTheDocument();
  });

  it('asks an admin for one member in the singular, without calling the API', async () => {
    render(<MemoryRouter><TeamAggregate /></MemoryRouter>);
    expect(await screen.findByText('Lina Haddad')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Build team view' }));
    expect(await screen.findByText('Select at least one member.')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('says so when the people list cannot load, instead of "no candidates match"', async () => {
    api.get.mockRejectedValue(new Error('down'));
    render(<MemoryRouter><TeamAggregate /></MemoryRouter>);
    expect(await screen.findByText('Could not load the people list. Reload the page to try again.')).toBeInTheDocument();
    expect(screen.queryByText('No candidates match.')).not.toBeInTheDocument();
  });
});
