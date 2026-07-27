import { describe, expect, it } from 'vitest';
import { buildQualityRows, deriveQualityMetrics } from '../reportQuality';

const dimensions = [
  { dimension_id: 'D1-CE', standardized_score: 70, confidence_band: 'high', output_state: 'VISIBLE' },
  { dimension_id: 'D1-EO', standardized_score: 90, confidence_band: 'unacceptable', output_state: 'NOT_RELIABLY_MEASURED' },
];

describe('restricted report quality metrics', () => {
  it('derives the release metrics for reports created before metrics were persisted', () => {
    expect(deriveQualityMetrics({ validity_state: 'VALID' }, dimensions)).toEqual({
      reliability: 92,
      validity: 95,
      fairness: 100,
      coverage: 50,
      coverage_numerator: 1,
      coverage_denominator: 2,
    });
  });

  it('prefers the exact metrics and thresholds persisted by the release gate', () => {
    const report = {
      layer_a: {
        quality_metrics: { reliability: 72, validity: 43, fairness: 78, coverage: 43 },
        quality_thresholds: { reliability: 80, validity: 85, fairness: 70, coverage: 90 },
      },
    };

    expect(buildQualityRows(report, dimensions)).toEqual([
      { metric: 'reliability', value: 72, threshold: 80, passed: false },
      { metric: 'validity', value: 43, threshold: 85, passed: false },
      { metric: 'fairness', value: 78, threshold: 70, passed: true },
      { metric: 'coverage', value: 43, threshold: 90, passed: false },
    ]);
  });
});
