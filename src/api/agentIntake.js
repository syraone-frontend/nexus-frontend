import api from '@/lib/http';
import { normalizeLanguage } from './userPreferences.js';

const BASE = '/agent-intake/sessions';

function activeLanguage(language) {
  const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('lang') : null;
  return normalizeLanguage(stored || language);
}

/**
 * Create a new agent-intake session.
 * @param {string} language - User's active language (e.g., 'en', 'ar')
 * @returns {Promise<object>} Session object
 */
export async function createSession(language = 'en') {
  const res = await api.post(BASE, { language: activeLanguage(language) });
  return res.data;
}

/**
 * Post a user turn to an existing session.
 * @param {string} sessionId
 * @param {string} message
 * @returns {Promise<object>} Updated session object
 */
export async function postTurn(sessionId, message, language = 'en') {
  // Send the language the admin is looking at RIGHT NOW. Without it the agent
  // inferred the language from the existing transcript, so switching to Arabic
  // part-way through left every later reply in English.
  const res = await api.post(`${BASE}/${sessionId}/turns`, {
    message,
    language: activeLanguage(language),
  });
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
 * @param {string} language - User's preferred language (e.g., 'en', 'ar')
 * @returns {Promise<{suggestions: Record<string,string>}>}
 */
export async function getSuggestions(sessionId, language = 'en') {
  const res = await api.post(`${BASE}/${sessionId}/suggestions`, { language: activeLanguage(language) });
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
