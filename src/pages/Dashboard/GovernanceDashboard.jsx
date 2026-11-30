import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api, { API_ROOT_URL } from '@/lib/http';
import { TONE } from '@/lib/chartTheme';

/* ── Static governance configuration ── */
const V1_RULES = [
  { ruleKey: 'p1Rule', detailKey: 'p1Detail', color: TONE.tomato },
  { ruleKey: 'p2Rule', detailKey: 'p2Detail', color: TONE.pine },
  { ruleKey: 'p3Rule', detailKey: 'p3Detail', color: TONE.pine },
  { ruleKey: 'p4Rule', detailKey: 'p4Detail', color: TONE.pine },
  { ruleKey: 'p5Rule', detailKey: 'p5Detail', color: TONE.pine },
  { ruleKey: 'p6Rule', detailKey: 'p6Detail', color: TONE.pine },
  { ruleKey: 'p7Rule', detailKey: 'p7Detail', color: TONE.butter },
];

const PENDING_REVIEW_STATES = new Set(['under_review', 'reviewed']);

const NON_NEGOTIABLES = [
  'v1Scope',
  'drBlocked',
  'noOmnibus',
  'rolefitBlueprint',
  'auditSev1',
  'consentPerUseCase',
];

export default function GovernanceDashboard() {
  const { t } = useTranslation('dashboard');
  const { user } = useAuth();
  const [systemHealth, setSystemHealth] = useState(null);
  const [pendingReviewCount, setPendingReviewCount] = useState(null);

  useEffect(() => {
    // Check system health (at root, not under /api/v1)
    fetch(`${API_ROOT_URL}/health`)
      .then(r => setSystemHealth(r.ok ? 'ok' : 'error'))
      .catch(() => setSystemHealth('error'));

    // Load blueprints pending review
    api.get('/blueprints').then(r => {
      if (Array.isArray(r.data)) {
        // The API field is approval_status; `status` is kept for older payloads
        const pending = r.data.filter(bp =>
          PENDING_REVIEW_STATES.has(String(bp.approval_status ?? bp.status ?? '').toLowerCase())
        ).length;
        setPendingReviewCount(pending);
      }
    }).catch(() => {});
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <p className="section-label mb-2">{t('governance.eyebrow')}</p>
        <h1 className="text-[clamp(28px,2.6vw,38px)] font-semibold leading-[1.04] tracking-[-0.025em] text-[var(--sy-text)]">
          <Trans
            t={t}
            i18nKey="governance.welcome"
            values={{ name: user?.full_name || '' }}
            components={{ name: <span className="text-[var(--sy-muted)]" /> }}
          />
        </h1>
        <p className="text-[13.5px] text-[var(--sy-muted)] mt-2">{t('governance.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile dot={TONE.ink} label={t('governance.stats.rulesLabel')} value="7" sub={t('governance.stats.rulesSub')} />
        <StatTile dot={TONE.ink} label={t('governance.stats.nonNegotiablesLabel')} value="6" sub={t('governance.stats.nonNegotiablesSub')} />
        {/* Awaiting a decision = butter */}
        <StatTile
          dot="var(--sy-butter)"
          label={t('governance.stats.pendingReviewLabel')}
          value={pendingReviewCount !== null ? pendingReviewCount : '-'}
          sub={t('governance.stats.pendingReviewSub')}
        />
        <div className="glass-card p-5">
          <div className="flex items-center gap-2 mb-2">
            <span aria-hidden="true" className="w-2 h-2 shrink-0 rounded-full" style={{ background: systemHealth === 'ok' ? 'var(--sy-good)' : systemHealth === 'error' ? 'var(--sy-bad)' : 'var(--sy-butter)' }} />
            <p className="text-[12.5px] font-semibold text-[var(--sy-muted)]">{t('governance.stats.complianceLabel')}</p>
          </div>
          <p
            className="text-[clamp(26px,2.6vw,32px)] font-semibold leading-none tracking-[-0.03em] tabular-nums"
            style={{ color: systemHealth === 'error' ? 'var(--sy-bad)' : 'var(--sy-text)' }}
          >
            {systemHealth === 'ok' ? '100%' : systemHealth === 'error' ? t('governance.stats.complianceErrorValue') : t('governance.stats.complianceCheckingValue')}
          </p>
          <p className="text-xs text-[var(--sy-muted)] mt-2">
            {systemHealth === 'ok'
              ? t('governance.stats.complianceOk')
              : systemHealth === 'error'
                ? t('governance.stats.complianceError')
                : t('governance.stats.complianceChecking')}
          </p>
        </div>
      </div>

      <div>
        <h2 className="section-label mb-3">{t('governance.quickActions')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Link to="/admin/blueprints" className={LINK_CARD}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)]">{t('governance.reviewAssessments')}</p>
                <p className="text-[13px] text-[var(--sy-muted)] mt-1">{t('governance.reviewAssessmentsDesc')}</p>
              </div>
              {pendingReviewCount !== null && pendingReviewCount > 0 && (
                <span className="shrink-0 rounded-full bg-[var(--sy-butter)] px-2.5 py-0.5 text-[11.5px] font-bold text-[var(--sy-on-butter)] tabular-nums">
                  {pendingReviewCount}
                </span>
              )}
            </div>
          </Link>
          <Link to="/admin/report-reviews" className={LINK_CARD}>
            <p className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)]">{t('governance.reportReviews')}</p>
            <p className="text-[13px] text-[var(--sy-muted)] mt-1">{t('governance.reportReviewsDesc')}</p>
          </Link>
          <Link to="/admin/governance" className={LINK_CARD}>
            <p className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)]">{t('governance.governanceOverview')}</p>
            <p className="text-[13px] text-[var(--sy-muted)] mt-1">{t('governance.governanceOverviewDesc')}</p>
          </Link>
        </div>
      </div>

      <div className="glass-card p-5">
        <h2 className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)] mb-2">{t('governance.ruleStatusTitle')}</h2>
        <div>
          {V1_RULES.map((r, i) => (
            <div key={i} className="flex items-center gap-4 py-3 border-b border-[var(--sy-line)] last:border-0">
              <span aria-hidden="true" className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: r.color }} />
              <div className="flex-1 min-w-0">
                <p className="text-[13.5px] font-semibold text-[var(--sy-text)]">{t(`governance.rules.${r.ruleKey}`)}</p>
                <p className="text-xs text-[var(--sy-muted)]">{t(`governance.rules.${r.detailKey}`)}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--sy-well)] px-2.5 py-1 text-xs font-semibold text-[var(--sy-text)]">
                <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-[var(--sy-good)]" />
                {t('governance.ruleStatusActive')}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="glass-card p-5">
        <h2 className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)] mb-3">{t('governance.nonNegotiablesTitle')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {NON_NEGOTIABLES.map((key, i) => (
            <div key={i} className="flex items-start gap-3 rounded-[14px] bg-[var(--sy-well)] p-3">
              <span aria-hidden="true" className="text-[var(--sy-text)] mt-0.5">{'\u2726'}</span>
              <p className="text-[13.5px] text-[var(--sy-text)]">{t(`governance.nonNegotiables.${key}`)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const LINK_CARD = 'glass-card block p-5 transition-colors hover:bg-[var(--sy-glass-2)]';

function StatTile({ dot, label, value, sub }) {
  return (
    <div className="glass-card p-5">
      <div className="flex items-center gap-2 mb-2">
        <span aria-hidden="true" className="w-2 h-2 shrink-0 rounded-full" style={{ background: dot }} />
        <p className="text-[12.5px] font-semibold text-[var(--sy-muted)]">{label}</p>
      </div>
      <p className="text-[clamp(26px,2.6vw,32px)] font-semibold leading-none tracking-[-0.03em] text-[var(--sy-text)] tabular-nums">{value}</p>
      <p className="text-xs text-[var(--sy-muted)] mt-2">{sub}</p>
    </div>
  );
}
