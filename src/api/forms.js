import api from '@/lib/http';

/**
 * One assessment form's metadata. GET /forms/{form_id}
 * (admin: any form; assessor: only forms they created, others 404).
 */
export async function getForm(formId) {
  const { data } = await api.get(`/forms/${formId}`);
  return data;
}

/**
 * Ordered items of a form with full stem text and dimension names.
 * GET /assessment-agent/preview/{form_id} (admin + owning assessor).
 */
export async function getFormPreview(formId) {
  const { data } = await api.get(`/assessment-agent/preview/${formId}`);
  return data;
}

/**
 * Start a session on a form for the signed-in staff member, to try the form
 * themselves. POST /sessions (admin + assessor; candidates cannot self-start).
 */
export async function startSelfSession({ formId, useCase = 'self_reflection' }) {
  const { data } = await api.post('/sessions', { form_id: formId, use_case: useCase });
  return data;
}
