import api from '@/services/api';

const BASE = '/agent-intake/sessions';

/**
 * Create a new agent-intake session.
 * @returns {Promise<object>} Session object
 */
export async function createSession() {
  const res = await api.post(BASE);
  return res.data;
}

/**
 * Post a user turn to an existing session.
 * @param {string} sessionId
 * @param {string} message
 * @returns {Promise<object>} Updated session object
 */
export async function postTurn(sessionId, message) {
  const res = await api.post(`${BASE}/${sessionId}/turns`, { message });
  return res.data;
}

/**
 * Finalize an intake session and generate the role blueprint.
 * @param {string} sessionId
 * @returns {Promise<object>} Finalized session object
 */
export async function finalize(sessionId) {
  const res = await api.post(`${BASE}/${sessionId}/finalize`);
  return res.data;
}

/**
 * Generate (or fetch cached) per-step suggestions for an intake session.
 * Requires role_identity.role_title to be captured first.
 * @param {string} sessionId
 * @returns {Promise<{suggestions: Record<string,string>}>}
 */
export async function getSuggestions(sessionId) {
  const res = await api.post(`${BASE}/${sessionId}/suggestions`);
  return res.data;
}

/**
 * Fetch the current state of a session.
 * @param {string} sessionId
 * @returns {Promise<object>} Session object
 */
export async function getSession(sessionId) {
  const res = await api.get(`${BASE}/${sessionId}`);
  return res.data;
}
