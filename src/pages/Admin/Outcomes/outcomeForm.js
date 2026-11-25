// Outcome record form: who may submit it and how it is validated.

/** Roles the backend lets record an outcome (POST /outcomes). */
export const OUTCOME_WRITE_ROLES = ['admin', 'governance'];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const EMPTY_FORM = {
  blueprint_id: '',
  candidate_session_id: '',
  performance_metric: '',
  performance_value: '',
  observed_on: '',
  notes: '',
};

/** Field → error key for an invalid form, or an empty object when it can be sent. */
export function validateOutcomeForm(form) {
  const errors = {};
  if (!form.blueprint_id) errors.blueprint_id = 'blueprint';
  if (!UUID_RE.test(String(form.candidate_session_id || '').trim())) errors.candidate_session_id = 'session';
  const metric = String(form.performance_metric || '').trim();
  if (!metric || metric.length > 100) errors.performance_metric = 'metric';
  const raw = String(form.performance_value ?? '').trim();
  const value = Number(raw);
  if (raw === '' || !Number.isFinite(value) || value < 0 || value > 1) errors.performance_value = 'value';
  return errors;
}
