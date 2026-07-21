import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn() } }));

import api from '@/lib/http';
import { getBestSessionReport, dedupeReportsBySession } from './sessionReport.js';

beforeEach(() => vi.clearAllMocks());

describe('dedupeReportsBySession', () => {
  it('keeps one (the first) row per session_id', () => {
    const out = dedupeReportsBySession([
      { session_id: 's1', audience_type: 'admin' },
      { session_id: 's1', audience_type: 'candidate' },
      { session_id: 's2', audience_type: 'candidate' },
    ]);
    expect(out.map((r) => r.session_id)).toEqual(['s1', 's2']);
    expect(out[0].audience_type).toBe('admin');
  });

  it('tolerates non-arrays', () => {
    expect(dedupeReportsBySession(undefined)).toEqual([]);
    expect(dedupeReportsBySession(null)).toEqual([]);
  });
});

describe('getBestSessionReport', () => {
  it('prefers the admin audience and fetches it via the correct route', async () => {
    api.get
      .mockResolvedValueOnce({ data: [{ audience_type: 'candidate' }, { audience_type: 'admin' }] })
      .mockResolvedValueOnce({ data: { id: 'r1', audience_type: 'admin' } });
    const rep = await getBestSessionReport('s1');
    expect(api.get).toHaveBeenNthCalledWith(1, '/reports/session/s1?language=en');
    expect(api.get).toHaveBeenNthCalledWith(2, '/reports/session/s1/audience/admin?language=en');
    expect(rep.audience_type).toBe('admin');
  });

  it('requests Arabic reports when Arabic is selected', async () => {
    api.get
      .mockResolvedValueOnce({ data: [{ audience_type: 'admin' }] })
      .mockResolvedValueOnce({ data: { id: 'r1', audience_type: 'admin', report_language: 'ar' } });
    const rep = await getBestSessionReport('s1', ['admin'], 'ar');
    expect(api.get).toHaveBeenNthCalledWith(1, '/reports/session/s1?language=ar');
    expect(api.get).toHaveBeenNthCalledWith(2, '/reports/session/s1/audience/admin?language=ar');
    expect(rep.report_language).toBe('ar');
  });

  it('falls back to assessor when no admin report exists', async () => {
    api.get
      .mockResolvedValueOnce({ data: [{ audience_type: 'candidate' }, { audience_type: 'assessor' }] })
      .mockResolvedValueOnce({ data: { audience_type: 'assessor' } });
    const rep = await getBestSessionReport('s1');
    expect(api.get).toHaveBeenNthCalledWith(2, '/reports/session/s1/audience/assessor?language=en');
    expect(rep.audience_type).toBe('assessor');
  });

  it('throws NO_FULL_REPORT (and skips the second fetch) when only a candidate report exists', async () => {
    api.get.mockResolvedValueOnce({ data: [{ audience_type: 'candidate' }] });
    await expect(getBestSessionReport('s1')).rejects.toMatchObject({ code: 'NO_FULL_REPORT' });
    expect(api.get).toHaveBeenCalledTimes(1);
  });
});
