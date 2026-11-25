// admin/GovernancePanel.jsx — Section 07 — three grouped cards + disclaimers
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isMeasuredDimension } from '../dimensionVisibility';
import { useReveal } from './util';
import { glossaryLabel } from '@/i18n/enumLabel';
import { displayReleaseDecision } from '@/lib/reportRelease';

export default function GovernancePanel({ report }) {
  const { t } = useTranslation('reports');
  const ref = useRef(null);
  const [revealed, setRevealed] = useState(false);
  useReveal(ref, () => setRevealed(true));

  const layerE = report?.layer_e || report?.layer_e_governance || {};
  const dimensions = report?.layer_b?.dimensions || [];
  const visible = dimensions.filter(isMeasuredDimension).length;
  const hidden = dimensions.length - visible;
  const releaseDecision = (report?.release_decision || '—').replace(/_/g, ' ').toUpperCase();
  const releaseLabel = glossaryLabel(t, 'releaseDecision', displayReleaseDecision(report)).toUpperCase() || '—';
  const useCase = glossaryLabel(t, 'useCase', report?.use_case || report?.layer_a?.purpose) || '—';
  const validityState = report?.validity_state || '—';
  const policyVersion = report?.reporting_policy_version || '—';
  const scoringVersion = layerE.scoring_version || report?.layer_a?.scoring_version || '—';
  const explicitHumanReview = report?.human_review_required
    ?? report?.layer_a?.human_review_required
    ?? layerE.human_review_required;
  const humanReviewRequired = Boolean(explicitHumanReview)
    || releaseDecision.includes('REVIEW')
    || releaseDecision.includes('HOLD');

  // Methods used (deduped)
  const methods = Array.from(new Set(dimensions.map(d => d.scoring_method).filter(Boolean)));
  const methodLabel = methods.length ? methods.join(' / ') : '—';

  return (
    <section id="sec-governance" data-name={t('admin.cinematic.sections.governance')} data-anim ref={ref} className={revealed ? 'in' : ''}>
      <div className="section-head">
        <div className="section-num">{t('admin.cinematic.governance.sectionNum')}</div>
        <div className="section-title">{t('admin.cinematic.governance.title')}</div>
        <div className="section-blurb">
          {t('admin.cinematic.governance.blurb')}
        </div>
      </div>
      <div className="gov-grid">
        <div className="gov-card">
          <div className="title">{t('admin.cinematic.governance.cards.validityRelease')}</div>
          <div className="gov-row"><span className="k">{t('admin.cinematic.governance.labels.validityState')}</span><span className={'v ' + (validityState === 'VALID' ? 'green' : 'gold')}>{validityState === '—' ? '—' : glossaryLabel(t, 'validityState', validityState)}</span></div>
          <div className="gov-row"><span className="k">{t('admin.cinematic.governance.labels.releaseDecision')}</span><span className="v"><span className="gov-status-pill">{releaseLabel}</span></span></div>
          <div className="gov-row"><span className="k">{t('admin.cinematic.governance.labels.qcFlags')}</span><span className="v">{layerE.qc_flag_count ?? 0}</span></div>
          <div className="gov-row"><span className="k">{t('admin.cinematic.governance.labels.humanReview')}</span><span className="v">{humanReviewRequired ? t('admin.cinematic.governance.labels.humanReviewRequired') : t('admin.cinematic.governance.labels.humanReviewNotRequired')}</span></div>
        </div>
        <div className="gov-card">
          <div className="title">{t('admin.cinematic.governance.cards.scoring')}</div>
          <div className="gov-row"><span className="k">{t('admin.cinematic.governance.labels.method')}</span><span className="v teal">{methodLabel}</span></div>
          <div className="gov-row"><span className="k">{t('admin.cinematic.governance.labels.version')}</span><span className="v">{scoringVersion}</span></div>
          <div className="gov-row"><span className="k">{t('admin.cinematic.governance.labels.dimensions')}</span><span className="v">{visible} / {dimensions.length}</span></div>
        </div>
        <div className="gov-card">
          <div className="title">{t('admin.cinematic.governance.cards.policy')}</div>
          <div className="gov-row"><span className="k">{t('admin.cinematic.governance.labels.version')}</span><span className="v">{policyVersion}</span></div>
          <div className="gov-row"><span className="k">{t('admin.cinematic.governance.labels.useCase')}</span><span className="v">{useCase}</span></div>
          <div className="gov-row"><span className="k">{t('admin.cinematic.governance.labels.visibleDims')}</span><span className="v">{visible}</span></div>
          <div className="gov-row"><span className="k">{t('admin.cinematic.governance.labels.hiddenByGate')}</span><span className="v">{hidden}</span></div>
        </div>
      </div>
      <div className="disclaimers">
        <span><strong>{t('admin.cinematic.governance.disclaimers.scales')}</strong>{t('admin.cinematic.governance.disclaimers.scalesValue')}</span>
        <span><strong>{t('admin.cinematic.governance.disclaimers.bands')}</strong>{t('admin.cinematic.governance.disclaimers.bandsValue')}</span>
        <span><strong>{t('admin.cinematic.governance.disclaimers.confidence')}</strong>{t('admin.cinematic.governance.disclaimers.confidenceValue')}</span>
        <span><strong>{t('admin.cinematic.governance.disclaimers.framework')}</strong>{t('admin.cinematic.governance.disclaimers.frameworkValue')}</span>
      </div>
    </section>
  );
}
