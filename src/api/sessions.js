import api from '@/services/api';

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
