import { describe, it, expect, vi, beforeEach } from 'vitest';
import api from '@/lib/http';
import {
  triggerScoringAllowingConflict,
  generateSessionReports,
  failedReportItems,
} from '../scoringActions';

vi.mock('@/lib/http', () => ({ default: { post: vi.fn() } }));

describe('triggerScoringAllowingConflict', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the run on success', async () => {
    api.post.mockResolvedValue({ data: { id: 'run-1' } });
    await expect(triggerScoringAllowingConflict('s1')).resolves.toEqual({ alreadyScored: false, run: { id: 'run-1' } });
    expect(api.post).toHaveBeenCalledWith('/scoring/trigger/s1');
  });

  it('treats 409 as already scored', async () => {
    api.post.mockRejectedValue({ response: { status: 409, data: { error_code: 'CONFLICT' } } });
    await expect(triggerScoringAllowingConflict('s1')).resolves.toEqual({ alreadyScored: true, run: null });
  });

  it('rethrows other errors', async () => {
    const err = { response: { status: 400, data: { error_code: 'CONSENT_REQUIRED' } } };
    api.post.mockRejectedValue(err);
    await expect(triggerScoringAllowingConflict('s1')).rejects.toBe(err);
  });
});

describe('generateSessionReports', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the ok:false items', async () => {
    api.post.mockResolvedValue({ data: { reports: [
      { audience: 'candidate', ok: true, report_id: 'r1' },
      { audience: 'admin', ok: false, error_code: 'X', detail: 'boom' },
    ] } });
    const { failed } = await generateSessionReports('s1', 'en');
    expect(failed).toEqual([{ audience: 'admin', ok: false, error_code: 'X', detail: 'boom' }]);
    expect(api.post).toHaveBeenCalledWith('/reports/generate/s1?audiences=candidate&audiences=admin&language=en');
  });

  it('rejects on a 502 (all audiences failed)', async () => {
    api.post.mockRejectedValue({ response: { status: 502, data: { error_code: 'REPORT_GENERATION_FAILED' } } });
    await expect(generateSessionReports('s1', 'en')).rejects.toBeTruthy();
  });

  it('failedReportItems tolerates odd bodies', () => {
    expect(failedReportItems(null)).toEqual([]);
    expect(failedReportItems({ reports: 'x' })).toEqual([]);
  });
});
