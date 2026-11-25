/**
 * Map backend enum values to `admin:w3Scoring.*` keys, falling back to the raw
 * value when the backend sends something we have no label for yet.
 */
const CAI_BAND_KEYS = {
  'Strong contextual fit': 'strong',
  'Good fit with manageable stretch': 'good',
  'Mixed or conditional fit': 'mixed',
  'Weak fit': 'weak',
  'Poor fit': 'poor',
};

const FIT_BAND_KEYS = {
  'Strong Fit': 'strongFit',
  'Good Fit': 'goodFit',
  'Conditional Fit': 'conditionalFit',
  'Weak Fit': 'weakFit',
};

function lookup(t, group, value, keyMap) {
  if (value == null || value === '') return t('w3Scoring.common.none');
  const key = keyMap ? keyMap[value] : String(value).toLowerCase();
  if (!key) return String(value);
  return t(`w3Scoring.${group}.${key}`, { defaultValue: String(value) });
}

export const runStatusLabel = (t, v) => lookup(t, 'runStatus', v);
export const severityLabel = (t, v) => lookup(t, 'severity', v);
export const triggerLabel = (t, v) => lookup(t, 'trigger', v);
export const d6GovernanceLabel = (t, v) => lookup(t, 'd6Governance', v);
export const pipelineStatusLabel = (t, v) => lookup(t, 'pipelineStatus', v);
export const pipelineStageLabel = (t, v) => lookup(t, 'pipelineStage', v);
export const roleFitGovernanceLabel = (t, v) => lookup(t, 'roleFitGovernance', v);
export const confidenceLabel =(t, v) => lookup(t, 'confidence', v);
export const caiBandLabel = (t, v) => lookup(t, 'caiBand', v, CAI_BAND_KEYS);
export const fitBandLabel = (t, v) => lookup(t, 'fitBand', v, FIT_BAND_KEYS);
export const d6IndexLabel = (t, v) => lookup(t, 'd6Index', v, {
  CAI: 'CAI', DII: 'DII', AFI: 'AFI', ECFI: 'ECFI', SII: 'SII', DDI: 'DDI', PDRI: 'PDRI', ECSI: 'ECSI',
});

export function fmtNum(v, digits = 2) {
  return typeof v === 'number' && Number.isFinite(v) ? v.toFixed(digits) : '—';
}
