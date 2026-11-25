/**
 * Domain Performance card: put every domain on one 0-100 scale.
 *
 * D1, D3, D4 and D5 means are on the 1-5 rating scale. D2 (cognitive) is
 * IRT-scored, so its means are thetas centred on 0 (roughly -3..3); dividing
 * those by 5 gave "-1%". Map D2 through the standard-normal CDF instead, so a
 * theta of 0 reads as 50%.
 */

// Abramowitz-Stegun 7.1.26 erf approximation (|error| < 1.5e-7).
function normalCdf(z) {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

export function domainPercent(domainId, mean) {
  if (mean == null || Number.isNaN(mean)) return 0;
  const pct = domainId === 'D2' ? normalCdf(mean) * 100 : (mean / 5) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
}
