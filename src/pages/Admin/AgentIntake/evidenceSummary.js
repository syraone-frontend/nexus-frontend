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

/* BUG-56: the recap printed raw captured values — "Decision Scope 2 · 2 · 4 · 4",
   "Context: onsite", "Seniority Professional · 3". Scale fields, enum codes and
   years are now rendered with their human labels (EN/AR). Field and value
   codes follow the capture-tool schema in backend intake_prompts.py. */
const SCALE_FIELDS = new Set([
  'autonomy_level', 'complexity', 'ambiguity', 'risk',
  'influence_demand', 'conflict_load',
]);

/** Enum-valued fields → the admin i18n group holding their labels. */
const VALUE_GROUPS = {
  work_mode: 'agentIntake.evidence.values.workMode',
  flags: 'agentIntake.evidence.values.flag',
  level: 'contextForm.jobLevel',
};

function humanize(code) {
  return String(code).replace(/_/g, ' ');
}

function codeKey(code) {
  return String(code)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
}

/** Localised label of an evidence field key ("autonomy_level" → "Autonomy level"). */
function fieldLabel(key, t) {
  const fallback = humanize(key);
  return t ? t(`agentIntake.evidence.keys.${key}`, { defaultValue: fallback }) : fallback;
}

/** Localised label of one enum value ("onsite" → "On-site"); other values pass through. */
function valueLabel(key, value, t) {
  const group = VALUE_GROUPS[key];
  if (group && t && typeof value === 'string' && value.trim()) {
    return t(`${group}.${codeKey(value)}`, { defaultValue: humanize(value) });
  }
  return String(value);
}

/**
 * Human text of one captured field, or '' when there is nothing to show.
 * Without `t` (non-React callers) values are returned as captured.
 * `inline: false` drops the field name from scale values ("2/5") for
 * key/value layouts that already show it (BUG-57).
 */
function formatField(key, value, t, { inline = true } = {}) {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) {
    return value
      .map((it) => (it !== null && typeof it === 'object' ? labelOf(it) : valueLabel(key, it, t)))
      .filter(Boolean)
      .join(', ');
  }
  if (typeof value === 'object') return labelOf(value);
  if (!t) return String(value);
  if (typeof value === 'number' && SCALE_FIELDS.has(key)) {
    return inline
      ? t('agentIntake.evidence.scaleValue', { label: fieldLabel(key, t), value })
      : t('agentIntake.evidence.scaleOnly', { value });
  }
  if (typeof value === 'number' && key === 'years_experience_expected') {
    return t('agentIntake.evidence.yearsValue', { count: value });
  }
  if (typeof value === 'boolean') {
    return value ? fieldLabel(key, t) : '';
  }
  return valueLabel(key, value, t);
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
  for (const [k, v] of Object.entries(data)) {
    if (v === null || v === undefined) continue;
    if (typeof v === 'string' && !v.trim()) continue;
    // formatField() reads the human field (name/label/title/...) of objects
    // instead of serialising them — duties are {name, importance} pairs, and
    // JSON.stringify printed {"name":"...","importance":5} into the summary —
    // and labels scales, enum codes and years (BUG-56).
    const text = formatField(k, v, t);
    if (text) flat.push(text);
  }
  if (flat.length === 0) return notCaptured;
  return truncate(flat.join(' \u00B7 '), 110);
}

export { labelOf, truncate, summariseEvidence, formatField, fieldLabel };
