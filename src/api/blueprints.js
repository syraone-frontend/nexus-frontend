import api from '@/lib/http';

/**
 * Run the verification gate check for a blueprint.
 * @param {string} blueprintId
 * @returns {Promise<object>} GateReportResponse
 */
export async function gateCheck(blueprintId) {
  const res = await api.post(`/blueprints/${blueprintId}/gate-check`);
  return res.data;
}

/**
 * Move a blueprint to another lifecycle state (unified endpoint).
 * Roles: admin, governance, assessor (own blueprints only). approved/validated
 * need a reason; validated is governance-only.
 * @param {string} blueprintId
 * @param {string} toState  draft|under_review|approved|validated|deprecated|archived
 * @param {string} [reason]
 * @returns {Promise<object>} BlueprintResponse
 */
export async function transitionBlueprint(blueprintId, toState, reason) {
  const body = { to_state: toState };
  if (reason && reason.trim()) body.reason = reason.trim();
  const res = await api.post(`/blueprints/${blueprintId}/transition`, body);
  return res.data;
}

/**
 * Clone a blueprint as a new draft version.
 * @param {string} blueprintId
 * @param {{changeType?: 'major'|'minor'|'patch', changeSummary?: string}} [opts]
 * @returns {Promise<object>} BlueprintResponse of the NEW version
 */
export async function createBlueprintVersion(blueprintId, { changeType, changeSummary } = {}) {
  const body = {};
  if (changeType) body.change_type = changeType;
  if (changeSummary && changeSummary.trim()) body.change_summary = changeSummary.trim();
  const res = await api.post(`/blueprints/${blueprintId}/version`, body);
  return res.data;
}

/**
 * Fill in the missing Arabic text of a blueprint's authored prose.
 * @param {string} blueprintId
 * @returns {Promise<{blueprint_id: string, translated: object, left_untranslated: object, translation_status: string|null}>}
 */
export async function translateBlueprint(blueprintId) {
  const res = await api.post(`/blueprints/${blueprintId}/translate`);
  return res.data;
}

/**
 * Blueprint quality (BQ) with component breakdown and gate status.
 * @param {string} blueprintId
 * @returns {Promise<{blueprint_id: string, bq_score: number, components: object, gate_status: string}>}
 */
export async function getBlueprintQuality(blueprintId) {
  const res = await api.get(`/blueprints/${blueprintId}/quality-score`);
  return res.data;
}

/**
 * Both blueprints serialized for a client-side diff.
 * @param {string} blueprintId
 * @param {string} otherId
 * @returns {Promise<{a: object, b: object}>}
 */
export async function diffBlueprints(blueprintId, otherId) {
  const res = await api.get(`/blueprints/${blueprintId}/diff/${otherId}`);
  return res.data;
}

/**
 * Re-run the outcome-linkage regression. Admin/governance only. Returns the
 * `insufficient_data` stub until enough outcome records exist.
 * @param {string} blueprintId
 * @returns {Promise<object>} OutcomeLinkageResultResponse | OutcomeLinkageStub
 */
export async function recomputeOutcomeWeights(blueprintId) {
  const res = await api.post(`/blueprints/${blueprintId}/recompute-outcome-weights`);
  return res.data;
}
