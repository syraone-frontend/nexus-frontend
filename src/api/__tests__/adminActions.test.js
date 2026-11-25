import { describe, it, expect, vi, beforeEach } from 'vitest';
import api from '@/lib/http';
import {
  getDashboardSummary,
  assignCandidateOwner,
  setUserActive,
  purgeExpiredData,
  getV1Config,
  purgeRows,
} from '../adminActions';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn(), patch: vi.fn(), post: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());

describe('adminActions client', () => {
  it('GETs the dashboard summary', async () => {
    api.get.mockResolvedValue({ data: { counts: { users: 3 } } });
    expect(await getDashboardSummary()).toEqual({ counts: { users: 3 } });
    expect(api.get).toHaveBeenCalledWith('/analytics/dashboard-summary');
  });

  it('PATCHes the owner with assessor_id', async () => {
    api.patch.mockResolvedValue({ data: { id: 'c1', created_by: 'a1' } });
    await assignCandidateOwner('c1', 'a1');
    expect(api.patch).toHaveBeenCalledWith('/admin/users/c1/owner', { assessor_id: 'a1' });
  });

  it('PATCHes status with a boolean is_active', async () => {
    api.patch.mockResolvedValue({ data: {} });
    await setUserActive('u1', 0);
    expect(api.patch).toHaveBeenCalledWith('/admin/users/u1/status', { is_active: false });
  });

  it('POSTs the retention purge with no body', async () => {
    api.post.mockResolvedValue({ data: { status: 'completed', deleted: { audit_events: 2 } } });
    expect(await purgeExpiredData()).toEqual({ status: 'completed', deleted: { audit_events: 2 } });
    expect(api.post).toHaveBeenCalledWith('/admin/retention/purge');
  });

  it('GETs the v1 config', async () => {
    api.get.mockResolvedValue({ data: { retention: { data_months: 24 } } });
    expect((await getV1Config()).retention.data_months).toBe(24);
    expect(api.get).toHaveBeenCalledWith('/admin/v1-config');
  });
});

describe('purgeRows', () => {
  it('sorts deleted counts largest first and tolerates odd shapes', () => {
    expect(purgeRows({ deleted: { responses: 5, audit_events: 9, reports: 5 } }))
      .toEqual([['audit_events', 9], ['reports', 5], ['responses', 5]]);
    // Nothing expired: the API returns only audit_events
    expect(purgeRows({ deleted: { audit_events: 0 } })).toEqual([['audit_events', 0]]);
    expect(purgeRows(null)).toEqual([]);
    expect(purgeRows({ deleted: 'x' })).toEqual([]);
  });
});
