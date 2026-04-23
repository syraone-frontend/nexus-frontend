// admin/GovernancePanel.jsx — Section 07 — three grouped cards + disclaimers
import { useRef, useState } from 'react';
import { useReveal } from './util';

export default function GovernancePanel({ report }) {
  const ref = useRef(null);
  const [revealed, setRevealed] = useState(false);
  useReveal(ref, () => setRevealed(true));

  const layerE = report?.layer_e || report?.layer_e_governance || {};
  const dimensions = report?.layer_b?.dimensions || [];
  const visible = dimensions.filter((d) => d.output_state !== 'HIDDEN').length;
  const hidden = dimensions.length - visible;
  const releaseDecision = (report?.release_decision || '—').replace(/_/g, ' ').toUpperCase();
  const useCase = (report?.use_case || '—').replace(/_/g, ' ').toUpperCase();
  const validityState = report?.validity_state || '—';
  const policyVersion = report?.reporting_policy_version || '—';
  const scoringVersion = layerE.scoring_version || report?.layer_a?.scoring_version || '—';

  // Average SE across visible dims
  const seVals = dimensions.filter(d => d.output_state !== 'HIDDEN' && d.standard_error != null).map(d => d.standard_error);
  const avgSe = seVals.length ? (seVals.reduce((a, b) => a + b, 0) / seVals.length).toFixed(2) : '—';

  // Methods used (deduped)
  const methods = Array.from(new Set(dimensions.map(d => d.scoring_method).filter(Boolean)));
  const methodLabel = methods.length ? methods.join(' / ') : '—';

  return (
    <section id="sec-governance" data-name="GOVERNANCE" data-anim ref={ref} className={revealed ? 'in' : ''}>
      <div className="section-head">
        <div className="section-num">SECTION 07 · ADMIN ONLY</div>
        <div className="section-title">Governance &amp; Audit</div>
        <div className="section-blurb">
          Complete trail of QC decisions, validity signals, and visibility rulings the scoring and policy engines applied to this report.
        </div>
      </div>
      <div className="gov-grid">
        <div className="gov-card">
          <div className="title">VALIDITY &amp; RELEASE</div>
          <div className="gov-row"><span className="k">VALIDITY STATE</span><span className={'v ' + (validityState === 'VALID' ? 'green' : 'gold')}>{validityState}</span></div>
          <div className="gov-row"><span className="k">RELEASE DECISION</span><span className="v"><span className="gov-status-pill">{releaseDecision}</span></span></div>
          <div className="gov-row"><span className="k">QC FLAGS</span><span className="v">{layerE.qc_flag_count ?? 0}</span></div>
          <div className="gov-row"><span className="k">HUMAN REVIEW</span><span className="v">{releaseDecision.includes('HOLD') ? 'REQUIRED' : 'NOT REQUIRED'}</span></div>
        </div>
        <div className="gov-card">
          <div className="title">SCORING</div>
          <div className="gov-row"><span className="k">METHOD</span><span className="v teal">{methodLabel}</span></div>
          <div className="gov-row"><span className="k">VERSION</span><span className="v">{scoringVersion}</span></div>
          <div className="gov-row"><span className="k">DIMENSIONS</span><span className="v">{visible} / {dimensions.length}</span></div>
          <div className="gov-row"><span className="k">AVG SE</span><span className="v">{avgSe}</span></div>
        </div>
        <div className="gov-card">
          <div className="title">POLICY</div>
          <div className="gov-row"><span className="k">VERSION</span><span className="v">{policyVersion}</span></div>
          <div className="gov-row"><span className="k">USE CASE</span><span className="v">{useCase}</span></div>
          <div className="gov-row"><span className="k">VISIBLE DIMS</span><span className="v">{visible}</span></div>
          <div className="gov-row"><span className="k">HIDDEN BY GATE</span><span className="v">{hidden}</span></div>
        </div>
      </div>
      <div className="disclaimers">
        <span><strong>SCALES</strong>0–100 standardized</span>
        <span><strong>BANDS</strong>≥65 STRONG · 40–64 MODERATE · &lt;40 DEVELOPING</span>
        <span><strong>CONFIDENCE</strong>SE ≤ 0.25 HIGH · ≤ 0.35 MOD · ≤ 0.45 LOW</span>
        <span><strong>FRAMEWORK</strong>NEXUS v1</span>
      </div>
    </section>
  );
}
