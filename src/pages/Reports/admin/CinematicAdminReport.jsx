// admin/CinematicAdminReport.jsx — top-level page composition
import { useEffect, useRef, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import api from '@/services/api';
import './cinematic.css';
import Particles from './Particles';
import StickyTicker from './StickyTicker';
import CinematicHero from './CinematicHero';
import DimensionProfileChart from './DimensionProfileChart';
import StrengthsGrowthGrid from './StrengthsGrowthGrid';
import DomainBreakdownGrid from './DomainBreakdownGrid';
import GovernancePanel from './GovernancePanel';
import { getVisibleDims, computeBands, computeComposite, useScrollSpy, interpretComposite, topN, dimName } from './util';

const SECTIONS = [
  { id: 'sec-summary',     num: '01', label: 'SUMMARY' },
  { id: 'sec-dims',        num: '02', label: 'DIMENSIONS' },
  { id: 'sec-strengths',   num: '03', label: 'STRENGTHS' },
  { id: 'sec-growth',      num: '04', label: 'GROWTH' },
  { id: 'sec-domains',     num: '05', label: 'DOMAINS' },
  { id: 'sec-governance',  num: '07', label: 'GOVERNANCE' },
];

const EASTER_MESSAGES = [
  'NEXUS v1.0 · 5 DOMAINS · 18 DIMS',
  'PRESS N AGAIN · NEXT SIGNAL',
  'COMPOSITE COMPUTED · BANDS LOCKED',
  'SCORING FLOOR · 75 NON-OMITTED RESPONSES',
  'CINEMATIC · SCIENTIFIC INSTRUMENT',
];

export default function CinematicAdminReport({ report }) {
  const navigate = useNavigate();
  const [linkedDomain, setLinkedDomain] = useState(null);
  const [easterMsg, setEasterMsg] = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfMenuOpen, setPdfMenuOpen] = useState(false);
  const [pdfDomains, setPdfDomains] = useState([]);
  const easterTimerRef = useRef(null);

  const visibleDims = useMemo(() => getVisibleDims(report?.layer_b?.dimensions), [report]);
  const bands = useMemo(() => computeBands(visibleDims), [visibleDims]);
  const composite = useMemo(() => computeComposite(visibleDims), [visibleDims]);
  const interp = useMemo(() => interpretComposite(composite, bands, visibleDims), [composite, bands, visibleDims]);
  const leadStrength = useMemo(() => topN(visibleDims, 1)[0] || null, [visibleDims]);

  const subjectName = report?.layer_a?.subject_name || report?.subject_name || 'Subject';
  const useCase = report?.use_case || report?.layer_a?.purpose || '';
  const sessionId = report?.session_id;
  const scoringVersion = report?.layer_a?.scoring_version || '—';
  const policyVersion = report?.reporting_policy_version || '—';
  const releaseDecision = report?.release_decision || '—';
  const validityState = report?.validity_state || '—';

  // Cursor gradient
  useEffect(() => {
    const root = document.querySelector('.cinematic-admin-report');
    if (!root) return;
    let raf = 0;
    const onMove = (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        root.style.setProperty('--mx', ((e.clientX / window.innerWidth) * 100) + '%');
        root.style.setProperty('--my', ((e.clientY / window.innerHeight) * 100) + '%');
        raf = 0;
      });
    };
    document.addEventListener('mousemove', onMove);
    return () => document.removeEventListener('mousemove', onMove);
  }, []);

  // Load per-domain PDF options once the report is available
  useEffect(() => {
    if (!report?.id) return;
    api.get(`/reports/${report.id}/pdf/domains`)
      .then((r) => setPdfDomains(r.data?.domains || []))
      .catch(() => setPdfDomains([]));
  }, [report?.id]);

  // Close the PDF menu on outside click
  useEffect(() => {
    if (!pdfMenuOpen) return;
    const onClick = (e) => {
      if (!e.target.closest('.pdf-menu-wrapper')) setPdfMenuOpen(false);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [pdfMenuOpen]);

  async function downloadPdf(domainId = null) {
    if (!report?.id) return;
    setPdfLoading(true);
    setPdfMenuOpen(false);
    try {
      const qs = domainId ? `?domain=${encodeURIComponent(domainId)}` : '';
      const resp = await api.get(`/reports/${report.id}/pdf${qs}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      const suffix = domainId ? `-${domainId.toLowerCase()}` : '';
      a.download = `nexus-report-admin${suffix}-${(sessionId || 'session').slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert('PDF download failed: ' + (err.response?.data?.detail || err.message));
    } finally {
      setPdfLoading(false);
    }
  }

  // Easter egg
  useEffect(() => {
    let idx = 0;
    const onKey = (e) => {
      if (e.key !== 'n' && e.key !== 'N') return;
      if (e.target.matches?.('input, textarea')) return;
      const msg = EASTER_MESSAGES[idx % EASTER_MESSAGES.length];
      idx++;
      setEasterMsg(msg);
      clearTimeout(easterTimerRef.current);
      easterTimerRef.current = setTimeout(() => setEasterMsg(null), 3000);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      clearTimeout(easterTimerRef.current);
    };
  }, []);

  // Scroll-spy
  const sectionIds = useMemo(() => SECTIONS.map((s) => s.id), []);
  const activeSection = useScrollSpy(sectionIds);
  const activeMeta = SECTIONS.find((s) => s.id === activeSection) || SECTIONS[0];

  return (
    <div className="cinematic-admin-report">
      <div className="atmos">
        <div className="atmos-gradient" />
        <Particles />
        <div className="atmos-scan" />
      </div>

      <StickyTicker
        sectionLabel={`SECTION ${activeMeta.num} · ${activeMeta.label}`}
        sessionId={sessionId}
        composite={composite}
      />

      <div className="stage">
        <div style={{ marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => navigate('/reports')}
            style={{
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.10)',
              color: '#cfd4dc',
              padding: '8px 14px',
              borderRadius: 6,
              fontFamily: "'IBM Plex Mono', monospace",
              fontSize: 11,
              letterSpacing: '0.12em',
              cursor: 'pointer',
            }}
          >
            ← ALL REPORTS
          </button>

          <div className="pdf-menu-wrapper" style={{ position: 'relative' }}>
            <button
              type="button"
              disabled={pdfLoading || !report?.id}
              onClick={() => setPdfMenuOpen((v) => !v)}
              style={{
                background: pdfLoading ? 'rgba(91,233,211,0.10)' : 'linear-gradient(135deg, #5be9d3, #3ac4b0)',
                border: '1px solid rgba(91,233,211,0.4)',
                color: pdfLoading ? '#5be9d3' : '#06080d',
                padding: '9px 18px',
                borderRadius: 6,
                fontFamily: "'IBM Plex Mono', monospace",
                fontSize: 11,
                letterSpacing: '0.12em',
                fontWeight: 500,
                cursor: pdfLoading ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: pdfLoading ? 'none' : '0 0 20px rgba(91,233,211,0.3)',
                transition: 'all 0.2s ease',
              }}
            >
              {pdfLoading ? 'PREPARING…' : '↓ DOWNLOAD PDF'}
              <span style={{ fontSize: 9, opacity: 0.7 }}>{pdfMenuOpen ? '▲' : '▼'}</span>
            </button>

            {pdfMenuOpen && !pdfLoading && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  minWidth: 280,
                  background: 'rgba(10,14,22,0.98)',
                  backdropFilter: 'blur(12px)',
                  border: '1px solid rgba(255,255,255,0.10)',
                  borderRadius: 8,
                  padding: 6,
                  zIndex: 25,
                  boxShadow: '0 18px 50px -10px rgba(0,0,0,0.7)',
                }}
              >
                <button
                  type="button"
                  onClick={() => downloadPdf(null)}
                  style={{
                    width: '100%', textAlign: 'left', background: 'transparent',
                    border: 'none', color: '#f4f6fa', padding: '10px 12px',
                    fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, letterSpacing: '0.1em',
                    borderRadius: 4, cursor: 'pointer', display: 'flex',
                    justifyContent: 'space-between', alignItems: 'center',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(91,233,211,0.08)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <span>FULL REPORT</span>
                  <span style={{ fontSize: 9, color: '#5be9d3', letterSpacing: '0.14em' }}>ALL DOMAINS</span>
                </button>

                {pdfDomains.length > 0 && (
                  <div style={{ height: 1, background: 'rgba(255,255,255,0.06)', margin: '4px 4px' }} />
                )}

                {pdfDomains.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => downloadPdf(d.id)}
                    style={{
                      width: '100%', textAlign: 'left', background: 'transparent',
                      border: 'none', color: '#cfd4dc', padding: '10px 12px',
                      fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, letterSpacing: '0.08em',
                      borderRadius: 4, cursor: 'pointer', display: 'flex',
                      justifyContent: 'space-between', alignItems: 'center',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(91,233,211,0.08)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <span>{d.label}</span>
                    <span style={{ fontSize: 9, color: '#5be9d3', letterSpacing: '0.14em' }}>{d.id}</span>
                  </button>
                ))}

                {pdfDomains.length === 0 && (
                  <div style={{ padding: '8px 12px', fontSize: 10, color: '#8b94a3', fontFamily: "'IBM Plex Mono', monospace", letterSpacing: '0.08em' }}>
                    NO PER-DOMAIN OPTIONS AVAILABLE
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <CinematicHero
          composite={composite}
          bands={bands}
          total={visibleDims.length}
          subjectName={subjectName}
          useCase={useCase}
          sessionId={sessionId}
          scoringVersion={scoringVersion}
          policyVersion={policyVersion}
          releaseDecision={releaseDecision}
          validityState={validityState}
        />

        <div className="layout">
          <nav className="nav-rail">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={'#' + s.id}
                className={s.id === activeSection ? 'active' : ''}
              >
                <span className="num">{s.num}</span>{s.label}
              </a>
            ))}
          </nav>

          <div className="main">
            <section id="sec-summary" data-name="SUMMARY" data-anim className="in">
              <div className="section-head">
                <div className="section-num">SECTION 01</div>
                <div className="section-title">What This Score Means</div>
                <div className="section-blurb">
                  A plain-language read on the composite, the profile shape, and what stands out.
                </div>
              </div>
              <div className={'summary-card interp interp-' + interp.band}>
                <div className="interp-head">
                  <div className="interp-score">
                    <span className="big">{composite}</span>
                    <span className="scale">/ 100</span>
                  </div>
                  <div className="interp-title">
                    <div className="quote-tag">COMPOSITE · {interp.band.toUpperCase()}</div>
                    <div className="interp-headline">{interp.headline}</div>
                  </div>
                </div>
                <p className="interp-body">{interp.paragraph}</p>
                {interp.pattern && (
                  <p className="interp-pattern">{interp.pattern}</p>
                )}
                {leadStrength && (
                  <div className="interp-lead">
                    <span className="lbl">HIGHEST DIMENSION</span>
                    <strong>{dimName(leadStrength)}</strong>
                    <span className="v">{Math.round(leadStrength.standardized_score)}</span>
                  </div>
                )}
                <div className="interp-legend">
                  <span className="chip chip-strong">≥ 65 STRONG</span>
                  <span className="chip chip-mod">40 – 64 MODERATE</span>
                  <span className="chip chip-dev">&lt; 40 DEVELOPING</span>
                </div>
              </div>
            </section>

            <DimensionProfileChart visibleDims={visibleDims} onDomainHover={setLinkedDomain} />
            <StrengthsGrowthGrid kind="strengths" visibleDims={visibleDims} />
            <StrengthsGrowthGrid kind="growth" visibleDims={visibleDims} />
            <DomainBreakdownGrid visibleDims={visibleDims} linkedDomain={linkedDomain} />
            <GovernancePanel report={report} />
          </div>
        </div>
      </div>

      <div className={'easter-console' + (easterMsg ? ' show' : '')}>
        {easterMsg}
      </div>
    </div>
  );
}
