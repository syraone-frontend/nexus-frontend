/**
 * Extract per-field validation messages from a FastAPI 422 response.
 *
 * The backend answers a bad payload with
 *   detail: [{ loc: ["body", "password"], msg: "Value error, Password must be at least 8 characters" }]
 * `translateError` flattens that into one banner string, which loses the field
 * association. Forms need the association to mark the offending input and place
 * the message beside it, so they use this instead.
 *
 * Returns `{}` (never null) for any error that carries no structured field
 * detail, so callers can spread the result unconditionally.
 */
export function fieldErrors(err) {
  const detail = err?.response?.data?.detail;
  if (!Array.isArray(detail)) return {};

  const out = {};
  for (const d of detail) {
    // `loc` is ["body", <field>, ...]; anything else (query/path params, or a
    // bare string entry) has no field to attach to.
    const field = Array.isArray(d?.loc) && d.loc[0] === 'body' ? d.loc[1] : null;
    if (!field || typeof d.msg !== 'string') continue;
    // Pydantic prefixes custom validator messages with "Value error, ".
    out[field] = d.msg.replace(/^Value error,\s*/, '');
  }
  return out;
}
