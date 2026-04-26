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
