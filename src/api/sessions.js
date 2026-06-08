import api from '@/lib/http';

/**
 * Fetch the pipeline status for an assessment session.
 * @param {string} sessionId
 * @returns {Promise<object>} PipelineStatusResponse
 */
export async function getPipelineStatus(sessionId) {
  const res = await api.get(`/sessions/${sessionId}/pipeline-status`);
  return res.data;
}

/**
 * Fetch the assessment bundle for a session.
 * @param {string} sessionId
 * @returns {Promise<object>} AssessmentBundle
 */
export async function getAssessmentBundle(sessionId) {
  const res = await api.get(`/sessions/${sessionId}/assessment-bundle`);
  return res.data;
}

/**
 * Fetch the session's core detail (candidate, assessment, status, progress, dates).
 * @param {string} sessionId
 * @returns {Promise<object>} SessionDetail
 */
export async function getSessionDetail(sessionId) {
  const res = await api.get(`/sessions/${sessionId}/detail`);
  return res.data;
}

export async function voidSession(sessionId) {
  const res = await api.delete(`/sessions/${sessionId}`);
  return res.data;
}

export async function resetSession(sessionId) {
  const res = await api.post(`/sessions/${sessionId}/reset`);
  return res.data;
}

export async function reopenSession(sessionId) {
  const res = await api.post(`/sessions/${sessionId}/reopen`);
  return res.data;
}

export async function updateSession(sessionId, patch) {
  const res = await api.patch(`/sessions/${sessionId}`, patch);
  return res.data;
}

export async function updateCandidate(userId, patch) {
  const res = await api.patch(`/admin/users/${userId}`, patch);
  return res.data;
}
