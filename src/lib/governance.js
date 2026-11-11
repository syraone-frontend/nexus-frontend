/**
 * Normalise a GET /scoring/sessions/{id}/governance response.
 *
 * The endpoint returns the scoring-run envelope
 *   { id, session_id, status, error_details, governance_results: { qc_flags, ... } }
 * while older callers/tests used the flat governance object. Both shapes are
 * accepted. Returns null when the run carries no governance data (not yet
 * scored, failed run, or an empty payload) so callers can show "unavailable".
 */
export function normalizeGovernance(payload) {
  if (!payload || typeof payload !== 'object') return null;

  const inner =
    payload.governance_results && typeof payload.governance_results === 'object'
      ? payload.governance_results
      : 'governance_results' in payload
      ? null
      : payload;
  if (!inner) return null;

  const qcFlags = Array.isArray(inner.qc_flags) ? inner.qc_flags : [];
  const outputStates = inner.output_states && typeof inner.output_states === 'object' ? inner.output_states : {};
  const rqLevels =
    inner.dimension_rq_levels && typeof inner.dimension_rq_levels === 'object' ? inner.dimension_rq_levels : {};

  const hasData =
    inner.validity_state != null ||
    qcFlags.length > 0 ||
    Object.keys(outputStates).length > 0 ||
    Object.keys(rqLevels).length > 0;
  if (!hasData) return null;

  return {
    validity_state: inner.validity_state ?? null,
    qc_flag_count: typeof inner.qc_flag_count === 'number' ? inner.qc_flag_count : qcFlags.length,
    qc_flags: qcFlags,
    output_states: outputStates,
    dimension_rq_levels: rqLevels,
  };
}

/** Run-level metadata from the envelope (absent on the flat shape). */
export function governanceRunInfo(payload) {
  if (!payload || typeof payload !== 'object') return null;
  return {
    status: payload.status ?? null,
    errorDetails: payload.error_details ?? null,
    completedAt: payload.completed_at ?? null,
    scoringVersion: payload.scoring_version ?? null,
  };
}
