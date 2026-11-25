import { describe, it, expect, vi, beforeEach } from 'vitest';
import api from '@/lib/http';
import { listOutcomes, createOutcome } from '../outcomes';
import { aggregateTeam, parseIdList } from '../teams';
import { listDevPlansForSession, archiveDevPlan } from '../devPlans';
import { listContextsForSession, getContext } from '../contexts';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());

describe('outcomes client', () => {
  it('lists every outcome, or one blueprint\'s', async () => {
    api.get.mockResolvedValue({ data: [{ id: 'o1' }] });
    expect(await listOutcomes()).toEqual([{ id: 'o1' }]);
    expect(api.get).toHaveBeenLastCalledWith('/outcomes', undefined);
    await listOutcomes('bp1');
    expect(api.get).toHaveBeenLastCalledWith('/outcomes', { params: { blueprint_id: 'bp1' } });
  });

  it('reads a non-array body as an empty list', async () => {
    api.get.mockResolvedValue({ data: {} });
    expect(await listOutcomes()).toEqual([]);
  });

  it('posts a trimmed body and drops blank optional fields', async () => {
    api.post.mockResolvedValue({ data: { id: 'new' } });
    await createOutcome({
      blueprint_id: 'bp', candidate_session_id: 's', performance_metric: '  rating ',
      performance_value: '0.8', observed_at: '', notes: '   ',
    });
    expect(api.post).toHaveBeenCalledWith('/outcomes', {
      blueprint_id: 'bp', candidate_session_id: 's', performance_metric: 'rating', performance_value: 0.8,
    });
  });
});

describe('teams client', () => {
  it('never hands the composite score to the UI', async () => {
    api.post.mockResolvedValue({ data: { team_composite: 61.2, dimensions: [], reports_found: 3 } });
    const out = await aggregateTeam(['a', 'b'], ' Squad ');
    expect(api.post).toHaveBeenCalledWith('/teams/aggregate', { user_ids: ['a', 'b'], team_name: 'Squad' });
    expect(out).not.toHaveProperty('team_composite');
    expect(out.reports_found).toBe(3);
  });

  it('omits an empty team name', async () => {
    api.post.mockResolvedValue({ data: {} });
    await aggregateTeam(['a'], '  ');
    expect(api.post).toHaveBeenCalledWith('/teams/aggregate', { user_ids: ['a'] });
  });

  it('parses pasted IDs on commas, spaces and new lines, once each', () => {
    expect(parseIdList('a, b\nc  a;d')).toEqual(['a', 'b', 'c', 'd']);
    expect(parseIdList('')).toEqual([]);
  });
});

describe('dev plan + context clients', () => {
  it('hits the session and archive endpoints', async () => {
    api.get.mockResolvedValue({ data: [{ id: 'p' }] });
    api.delete.mockResolvedValue({ data: { ok: true } });
    expect(await listDevPlansForSession('s1')).toEqual([{ id: 'p' }]);
    expect(api.get).toHaveBeenLastCalledWith('/dev-plans/session/s1');
    expect(await archiveDevPlan('p1')).toEqual({ ok: true });
    expect(api.delete).toHaveBeenCalledWith('/dev-plans/p1');
  });

  it('hits both context endpoints', async () => {
    api.get.mockResolvedValue({ data: [{ id: 'c' }] });
    expect(await listContextsForSession('s1')).toEqual([{ id: 'c' }]);
    expect(api.get).toHaveBeenLastCalledWith('/contexts/session/s1');
    api.get.mockResolvedValue({ data: { id: 'c' } });
    expect(await getContext('c')).toEqual({ id: 'c' });
    expect(api.get).toHaveBeenLastCalledWith('/contexts/c');
  });
});
