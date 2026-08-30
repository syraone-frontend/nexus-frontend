/**
 * Evidence-formatting helpers for the intake blueprint summary.
 *
 * Extracted from BlueprintSummary.jsx: exporting non-component functions from a
 * component file breaks react-refresh, and these need to be unit-testable —
 * summariseEvidence() was printing raw JSON into the Duties section.
 */
function labelOf(item) {
  if (item == null) return '';
  if (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean') return String(item);
  if (Array.isArray(item)) return item.map(labelOf).filter(Boolean).join(', ');
  if (typeof item === 'object') {
    return (
      item.name ||
      item.label ||
      item.title ||
      item.duty ||
      item.description ||
      item.text ||
      item.value ||
      ''
    );
  }
  return '';
}

function truncate(str, max) {
  if (!str) return '';
  const s = String(str);
  return s.length > max ? s.slice(0, max - 1) + '\u2026' : s;
}

function summariseEvidence(data, t) {
  const notCaptured = t ? t('agentIntake.summary.notCaptured') : 'not captured';
  if (!data || typeof data !== 'object') return notCaptured;
  const flat = [];
  for (const v of Object.values(data)) {
    if (v === null || v === undefined) continue;
    if (Array.isArray(v)) {
      if (v.length === 0) continue;
      // labelOf() reads the human field (name/label/title/...) instead of
      // serialising the object. Duties are {name, importance} pairs, so
      // JSON.stringify printed {"name":"...","importance":5} into the summary.
      const labels = v.map(labelOf).filter(Boolean);
      if (labels.length) flat.push(labels.join(', '));
    } else if (typeof v === 'string') {
      if (v.trim()) flat.push(v);
    } else if (typeof v === 'object') {
      const label = labelOf(v);
      if (label) flat.push(label);
    } else {
      flat.push(String(v));
    }
  }
  if (flat.length === 0) return notCaptured;
  return truncate(flat.join(' \u00B7 '), 110);
}

export { labelOf, truncate, summariseEvidence };
