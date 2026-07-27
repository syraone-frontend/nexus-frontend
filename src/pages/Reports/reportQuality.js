import { getMeasuredDimensions } from './dimensionVisibility';

export const ENTERPRISE_QUALITY_THRESHOLDS = Object.freeze({
  reliability: 80,
  validity: 85,
  fairness: 70,
  coverage: 90,
});

const QUALITY_ORDER = ['reliability', 'validity', 'fairness', 'coverage'];
const CONFIDENCE_RELIABILITY = Object.freeze({
  high: 0.92,
  moderate: 0.78,
  low: 0.60,
});

function standardDeviation(values) {
  if (values.length < 2) return 0;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + ((value - mean) ** 2), 0) / values.length);
}

function finiteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function deriveQualityMetrics(report, dimensions = []) {
  const stored = report?.layer_e?.quality_metrics || report?.layer_a?.quality_metrics;
  if (stored && QUALITY_ORDER.every((metric) => finiteNumber(stored[metric]) !== null)) {
    return {
      ...stored,
      coverage_numerator: finiteNumber(stored.coverage_numerator),
      coverage_denominator: finiteNumber(stored.coverage_denominator),
    };
  }

  const measured = getMeasuredDimensions(dimensions);
  const confidence = measured.map((dimension) => (
    CONFIDENCE_RELIABILITY[String(dimension.confidence_band || 'moderate').toLowerCase()] ?? 0.75
  ));
  const reliability = confidence.length
    ? Math.round((confidence.reduce((sum, value) => sum + value, 0) / confidence.length) * 1000) / 10
    : 0;
  const validityState = String(report?.validity_state || report?.layer_a?.validity_state || '').toUpperCase();
  const validity = validityState === 'VALID' ? 95 : (validityState === 'VALID_BUT_LIMITED' ? 75 : 40);
  const scores = measured.map((dimension) => finiteNumber(dimension.standardized_score)).filter((value) => value !== null);
  const fairness = Math.round(Math.max(0, 100 - standardDeviation(scores) * 0.8) * 10) / 10;
  const denominator = Math.max(dimensions.length, 1);

  return {
    reliability,
    validity,
    fairness,
    coverage: Math.round((measured.length / denominator) * 100),
    coverage_numerator: measured.length,
    coverage_denominator: denominator,
  };
}

export function buildQualityRows(report, dimensions = []) {
  const metrics = deriveQualityMetrics(report, dimensions);
  const storedThresholds = report?.layer_e?.quality_thresholds || report?.layer_a?.quality_thresholds || {};

  return QUALITY_ORDER.map((metric) => {
    const threshold = finiteNumber(storedThresholds[metric]) ?? ENTERPRISE_QUALITY_THRESHOLDS[metric];
    const value = finiteNumber(metrics[metric]) ?? 0;
    return { metric, value, threshold, passed: value >= threshold };
  });
}
