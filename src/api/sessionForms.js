import api from '@/lib/http';

/**
 * Create a session-form derived from a base form for a given blueprint.
 * @param {{blueprintId: string, baseFormId: string, name?: string}} params
 */
export async function createSessionForm({ blueprintId, baseFormId, name }) {
  const body = { blueprint_id: blueprintId, base_form_id: baseFormId };
  if (name !== undefined) body.name = name;
  const res = await api.post('/session-forms/', body);
  return res.data;
}

/**
 * Fetch a session-form by id (with items).
 * @param {string} id
 */
export async function getSessionForm(id) {
  const res = await api.get(`/session-forms/${id}`);
  return res.data;
}

/**
 * Add a bank item to a session-form.
 * @param {string} id
 * @param {string} itemId
 * @param {string} module
 * @param {number} [sequenceOrder]
 */
export async function addBankItem(id, itemId, module, sequenceOrder) {
  const body = { item_id: itemId, module };
  if (sequenceOrder !== undefined) body.sequence_order = sequenceOrder;
  const res = await api.post(`/session-forms/${id}/items`, body);
  return res.data;
}

/**
 * Remove an item from a session-form.
 * @param {string} id
 * @param {string} sfiId
 */
export async function removeItem(id, sfiId) {
  const res = await api.delete(`/session-forms/${id}/items/${sfiId}`);
  return res.data;
}

/**
 * Reorder or move an item within / across modules of a session-form.
 * @param {string} id
 * @param {string} sfiId
 * @param {{sequence_order: number, module: string}} payload
 */
export async function reorderItem(id, sfiId, { sequence_order, module }) {
  const res = await api.patch(`/session-forms/${id}/items/${sfiId}`, {
    sequence_order,
    module,
  });
  return res.data;
}

/**
 * Author a custom item attached to a session-form.
 * @param {string} id
 * @param {object} payload  {stem, response_options, scoring, dimension_id, module}
 */
export async function authorCustomItem(id, payload) {
  const res = await api.post(`/session-forms/${id}/custom-items`, payload);
  return res.data;
}

/**
 * Auto-replace an item with another from the same dimension (fallback domain).
 * @param {string} id  session form id
 * @param {string} sfiId  session form item id
 */
export async function replaceItem(id, sfiId) {
  const res = await api.post(`/session-forms/${id}/items/${sfiId}/replace`);
  return res.data;
}

/**
 * Update per-domain count and/or timer on a draft session form.
 * @param {string} id
 * @param {{module: string, target_count?: number, time_seconds?: number}} payload
 */
export async function updateDomainConfig(id, { module, target_count, time_seconds }) {
  const body = { module };
  if (target_count !== undefined && target_count !== null) body.target_count = target_count;
  if (time_seconds !== undefined && time_seconds !== null) body.time_seconds = time_seconds;
  const res = await api.patch(`/session-forms/${id}/domain-config`, body);
  return res.data;
}
