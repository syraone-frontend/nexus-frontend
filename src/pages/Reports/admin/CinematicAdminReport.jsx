// admin/CinematicAdminReport.jsx — top-level page composition
import { useEffect, useRef, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import api, { translateError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import './cinematic.css';
import Particles from './Particles';
import StickyTicker from './StickyTicker';
import CinematicHero from './CinematicHero';
import DimensionProfileChart from './DimensionProfileChart';
import StrengthsGrowthGrid from './StrengthsGrowthGrid';
import DomainBreakdownGrid from './DomainBreakdownGrid';
import GovernancePanel from './GovernancePanel';
import Domain6Panel from './Domain6Panel';
import { getVisibleDims, computeBands, computeComposite, useScrollSpy, interpretComposite, topN, bottomN, localizedDimName } from './util';

const SECTION_KEYS = [
  { id: 'sec-summary',     num: '01', key: 'summary' },
  { id: 'sec-dims',        num: '02', key: 'dimensions' },
  { id: 'sec-strengths',   num: '03', key: 'strengths' },
  { id: 'sec-growth',      num: '04', key: 'growth' },
  { id: 'sec-domains',     num: '05', key: 'domains' },
  { id: 'sec-d6',          num: '06', key: 'domain6' },
  { id: 'sec-governance',  num: '07', key: 'governance' },
];

const EASTER_KEYS = ['msg1', 'msg2', 'msg3', 'msg4', 'msg5'];

export default function CinematicAdminReport({ report, embedded = false }) {
  const navigate = useNavigate();
  const { t } = useTranslation(['reports', 'glossary']);
  const SECTIONS = SECTION_KEYS.map((s) => ({ ...s, label: t(`admin.cinematic.sections.${s.key}`) }));
  const EASTER_MESSAGES = EASTER_KEYS.map((k) => t(`admin.cinematic.easter.${k}`));
  const [linkedDomain, setLinkedDomain] = useState(null);
  const [easterMsg, setEasterMsg] = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfMenuOpen, setPdfMenuOpen] = useState(false);
  const [pdfDomains, setPdfDomains] = useState([]);
  const easterTimerRef = useRef(null);

  const visibleDims = useMemo(() => getVisibleDims(report?.layer_b?.dimensions), [report]);
  const bands = useMemo(() => computeBands(visibleDims), [visibleDims]);
  const composite = useMemo(() => computeComposite(visibleDims), [visibleDims]);
  const leadStrength = useMemo(() => topN(visibleDims, 1)[0] || null, [visibleDims]);
  const bottomWatch = useMemo(() => bottomN(visibleDims, 1)[0] || null, [visibleDims]);

  const subjectName = report?.layer_a?.subject_name || report?.subject_name || t('admin.cinematic.subjectFallback');
  const interp = useMemo(
    () => interpretComposite(composite, bands, visibleDims, {
      subjectName,
      topStrength: leadStrength,
      bottomWatch,
    }),
    [composite, bands, visibleDims, subjectName, leadStrength, bottomWatch],
  );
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
      toast.error(t('admin.cinematic.actions.pdfFailedPrefix') + translateError(err));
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
  const sectionIds = useMemo(() => SECTION_KEYS.map((s) => s.id), []);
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
        sectionLabel={t('admin.cinematic.ticker.sectionPrefix', { num: activeMeta.num, label: activeMeta.label })}
        sessionId={sessionId}
        composite={composite}
      />

      <div className="stage">
        <div className="report-actions">
          {!embedded && (
            <button
              type="button"
              onClick={() => navigate('/reports')}
              className="report-btn report-btn-secondary"
            >
              {t('admin.cinematic.actions.allReports')}
            </button>
          )}

          <div className="pdf-menu-wrapper" style={{ position: 'relative' }}>
            <button
              type="button"
              disabled={pdfLoading || !report?.id}
              onClick={() => setPdfMenuOpen((v) => !v)}
              className={'report-btn report-btn-primary' + (pdfLoading ? ' is-loading' : '')}
            >
              {pdfLoading ? t('admin.cinematic.actions.preparing') : t('admin.cinematic.actions.downloadPdf')}
              <span className="pdf-menu-tag" style={{ opacity: 0.7 }}>{pdfMenuOpen ? '▲' : '▼'}</span>
            </button>

            {pdfMenuOpen && !pdfLoading && (
              <div className="pdf-menu">
                <button
                  type="button"
                  onClick={() => downloadPdf(null)}
                  className="pdf-menu-item primary"
                >
                  <span>{t('admin.cinematic.actions.fullReport')}</span>
                  <span className="pdf-menu-tag">{t('admin.cinematic.actions.allDomains')}</span>
                </button>

                {pdfDomains.length > 0 && (
                  <div className="pdf-menu-sep" />
                )}

                {pdfDomains.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => downloadPdf(d.id)}
                    className="pdf-menu-item"
                  >
                    <span>{d.label}</span>
                    <span className="pdf-menu-tag">{d.id}</span>
                  </button>
                ))}

                {pdfDomains.length === 0 && (
                  <div className="pdf-menu-empty">
                    {t('admin.cinematic.actions.noPerDomain')}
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
            <section id="sec-summary" data-name={t('admin.cinematic.sections.summary')} data-anim className="in">
              <div className="section-head">
                <div className="section-num">{t('admin.cinematic.summary.sectionNum')}</div>
                <div className="section-title">{t('admin.cinematic.summary.title')}</div>
                <div className="section-blurb">
                  {t('admin.cinematic.summary.blurb')}
                </div>
              </div>
              <div className={'summary-card interp interp-' + interp.band}>
                <div className="interp-head">
                  <div className="interp-score">
                    <span className="big">{composite}</span>
                    <span className="scale">/ 100</span>
                  </div>
                  <div className="interp-title">
                    <div className="quote-tag">{t('admin.cinematic.summary.compositeTag', { band: interp.band.toUpperCase() })}</div>
                    <div className="interp-headline">{interp.headline}</div>
                  </div>
                </div>
                <p className="interp-body">{interp.paragraph}</p>
                {interp.pattern && (
                  <p className="interp-pattern">{interp.pattern}</p>
                )}
                {leadStrength && (
                  <div className="interp-lead">
                    <span className="lbl">{t('admin.cinematic.summary.highestDim')}</span>
                    <strong>{localizedDimName(leadStrength, t)}</strong>
                    <span className="v">{Math.round(leadStrength.standardized_score)}</span>
                  </div>
                )}
                <div className="interp-legend">
                  <span className="chip chip-strong">{t('admin.cinematic.summary.legend.strong')}</span>
                  <span className="chip chip-mod">{t('admin.cinematic.summary.legend.moderate')}</span>
                  <span className="chip chip-dev">{t('admin.cinematic.summary.legend.developing')}</span>
                </div>
              </div>
            </section>

            <DimensionProfileChart visibleDims={visibleDims} onDomainHover={setLinkedDomain} />
            <StrengthsGrowthGrid kind="strengths" visibleDims={visibleDims} />
            <StrengthsGrowthGrid kind="growth" visibleDims={visibleDims} />
            <DomainBreakdownGrid visibleDims={visibleDims} linkedDomain={linkedDomain} />
            <Domain6Panel domain6={report?.domain6} />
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
