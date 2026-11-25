import api from '@/lib/http';

/**
 * Scoring internals: run inspection, exception flags, pipeline re-run,
 * calibration reload, Domain 6 and role-fit computation.
 *
 * Role guards (backend, app/api/scoring.py, domain6.py, role_fit.py):
 *   getScoringRun / listExceptionFlags  admin, governance, assessor (owner-scoped)
 *   rerunPipeline                       admin, assessor (owner-scoped)
 *   reloadCalibration                   admin
 *   getDomain6Scores / computeDomain6   admin, assessor (owner-scoped)
 *   computeRoleFit                      admin, governance
 * Keep SCORING_ROLES in sync so the UI hides what a role cannot do.
 */
export const SCORING_ROLES = {
  viewRun: ['admin', 'governance', 'assessor'],
  rerunPipeline: ['admin', 'assessor'],
  reloadCalibration: ['admin'],
  domain6: ['admin', 'assessor'],
  roleFit: ['admin', 'governance'],
};

export function canScoring(role, action) {
  return (SCORING_ROLES[action] || []).includes(role);
}

/** GET /scoring/runs/{run_id} -> ScoringRunResponse */
export async function getScoringRun(runId) {
  const { data } = await api.get(`/scoring/runs/${runId}`);
  return data;
}

/** GET /scoring/runs/{run_id}/exception-flags -> ConstructExceptionFlagResponse[] */
export async function listExceptionFlags(runId) {
  const { data } = await api.get(`/scoring/runs/${runId}/exception-flags`);
  return Array.isArray(data) ? data : [];
}

/**
 * POST /scoring/pipeline/rerun/{session_id}
 * -> { status, skipped_stages, role_fit_run_id, domain6_run_id }
 */
export async function rerunPipeline(sessionId) {
  const { data } = await api.post(`/scoring/pipeline/rerun/${sessionId}`);
  return data;
}

/** GET /scoring/calibration -> calibration metadata (admin). */
export async function getCalibrationMeta() {
  const { data } = await api.get('/scoring/calibration');
  return data;
}

/** POST /scoring/calibration/reload -> fresh calibration metadata (admin). */
export async function reloadCalibration() {
  const { data } = await api.post('/scoring/calibration/reload');
  return data;
}

/** GET /domain6/{session_id}/scores -> { run, scores[], cai_band } */
export async function getDomain6Scores(sessionId) {
  const { data } = await api.get(`/domain6/${sessionId}/scores`);
  return data;
}

/** POST /domain6/compute { session_id, context_id } -> { run, scores[], cai_band } */
export async function computeDomain6(sessionId, contextId) {
  const { data } = await api.post('/domain6/compute', {
    session_id: sessionId,
    context_id: contextId,
  });
  return data;
}

/** POST /role-fit/compute { session_id, blueprint_id } -> RoleFitRunResponse */
export async function computeRoleFit(sessionId, blueprintId) {
  const { data } = await api.post('/role-fit/compute', {
    session_id: sessionId,
    blueprint_id: blueprintId,
  });
  return data;
}
