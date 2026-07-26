const UNSCORED_OUTPUT_STATES = new Set([
  'HIDDEN',
  'BLOCKED',
  'NOT_GENERATED',
  'NOT_RELIABLY_MEASURED',
]);

export function normalizedOutputState(d) {
  return String(d?.output_state || '').toUpperCase();
}

export function scoreValue(d) {
  const rawScore = d?.standardized_score;
  if (rawScore == null || rawScore === '') return null;
  const score = Number(rawScore);
  return Number.isFinite(score) ? score : null;
}

export function isMeasuredDimension(d) {
  if (!d || d.visible === false || d.score_unknown || d.not_reliably_measured) return false;
  if (UNSCORED_OUTPUT_STATES.has(normalizedOutputState(d))) return false;
  return scoreValue(d) !== null;
}

export function getMeasuredDimensions(dimensions) {
  if (!Array.isArray(dimensions)) return [];
  return dimensions.filter(isMeasuredDimension);
}
