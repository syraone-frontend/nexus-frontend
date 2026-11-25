import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

import api from '@/lib/http';
import {
  canScoring, getScoringRun, listExceptionFlags, rerunPipeline, reloadCalibration,
  getCalibrationMeta, getDomain6Scores, computeDomain6, computeRoleFit,
} from './scoring.js';

beforeEach(() => vi.clearAllMocks());

describe('scoring api client', () => {
  it('reads a scoring run and its exception flags', async () => {
    api.get.mockResolvedValueOnce({ data: { id: 'r1' } }).mockResolvedValueOnce({ data: [{ id: 'f1' }] });
    expect(await getScoringRun('r1')).toEqual({ id: 'r1' });
    expect(await listExceptionFlags('r1')).toEqual([{ id: 'f1' }]);
    expect(api.get).toHaveBeenNthCalledWith(1, '/scoring/runs/r1');
    expect(api.get).toHaveBeenNthCalledWith(2, '/scoring/runs/r1/exception-flags');
  });

  it('treats a non-array flags payload as empty', async () => {
    api.get.mockResolvedValueOnce({ data: null });
    expect(await listExceptionFlags('r1')).toEqual([]);
  });

  it('posts pipeline rerun and calibration reload to the right routes', async () => {
    api.post.mockResolvedValue({ data: { ok: true } });
    await rerunPipeline('s1');
    await reloadCalibration();
    expect(api.post).toHaveBeenNthCalledWith(1, '/scoring/pipeline/rerun/s1');
    expect(api.post).toHaveBeenNthCalledWith(2, '/scoring/calibration/reload');
  });

  it('reads calibration metadata and latest Domain 6 scores', async () => {
    api.get.mockResolvedValue({ data: {} });
    await getCalibrationMeta();
    await getDomain6Scores('s1');
    expect(api.get).toHaveBeenNthCalledWith(1, '/scoring/calibration');
    expect(api.get).toHaveBeenNthCalledWith(2, '/domain6/s1/scores');
  });

  it('sends session + context / blueprint in the compute bodies', async () => {
    api.post.mockResolvedValue({ data: {} });
    await computeDomain6('s1', 'c1');
    await computeRoleFit('s1', 'b1');
    expect(api.post).toHaveBeenNthCalledWith(1, '/domain6/compute', { session_id: 's1', context_id: 'c1' });
    expect(api.post).toHaveBeenNthCalledWith(2, '/role-fit/compute', { session_id: 's1', blueprint_id: 'b1' });
  });

  it('mirrors the backend role guards', () => {
    expect(canScoring('assessor', 'rerunPipeline')).toBe(true);
    expect(canScoring('governance', 'rerunPipeline')).toBe(false);
    expect(canScoring('governance', 'viewRun')).toBe(true);
    expect(canScoring('assessor', 'reloadCalibration')).toBe(false);
    expect(canScoring('admin', 'reloadCalibration')).toBe(true);
    expect(canScoring('governance', 'domain6')).toBe(false);
    expect(canScoring('assessor', 'roleFit')).toBe(false);
    for (const role of ['candidate', 'manager', 'analytics', undefined]) {
      for (const action of ['viewRun', 'rerunPipeline', 'reloadCalibration', 'domain6', 'roleFit']) {
        expect(canScoring(role, action)).toBe(false);
      }
    }
  });
});
