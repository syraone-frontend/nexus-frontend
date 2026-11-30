/**
 * BlueprintHistory.jsx
 * Audit-trail page for a single role blueprint.
 * Route: /admin/blueprints/:id/history
 */

import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';

import { Card, CardContent } from '@/components/ui/card';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import { useAuth } from '@/hooks/useAuth';
import BlueprintLifecyclePanel from './BlueprintLifecyclePanel';
import BlueprintQualityPanel from './BlueprintQualityPanel';
import BlueprintDiffPanel from './BlueprintDiffPanel';
import OutcomeWeightsPanel from './OutcomeWeightsPanel';

const STATE_COLORS = {
  // Text-only state labels: butter-ink = needs a look, pine-line = approved,
  // bad = deprecated, muted = draft / archived.
  draft:        'text-sy-muted',
  under_review: 'text-[var(--sy-butter-ink)]',
  approved:     'text-[var(--sy-pine-line)]',
  validated:    'text-[var(--sy-pine-line)]',
  deprecated:   'text-sy-bad',
  archived:     'text-sy-muted',
};

const STATE_LABEL_KEYS = {
  draft: 'draft',
  under_review: 'underReview',
  approved: 'approved',
  validated: 'validated',
  deprecated: 'deprecated',
  archived: 'archived',
};

// Reasons the app itself sends with a lifecycle change are stored in English;
// show them translated. Anything else was typed by a person and stays as is.
const SYSTEM_REASON_KEYS = {
  'ready for review': 'readyForReview',
};

function reasonLabel(reason, t) {
  const key = SYSTEM_REASON_KEYS[String(reason).trim().toLowerCase()];
  return key ? t(`blueprintHistory.auditTrail.systemReason.${key}`) : reason;
}

function StateLabel({ state, t }) {
  const color = STATE_COLORS[state] || 'text-sy-muted';
  const key = STATE_LABEL_KEYS[state];
  const label = state
    ? (key ? t(`blueprintHistory.state.${key}`) : state.replace('_', ' '))
    : t('blueprintHistory.auditTrail.initialState');
  return (
    <span className={`font-semibold ${color}`}>
      {label}
    </span>
  );
}

export default function BlueprintHistory() {
  const { t, i18n } = useTranslation('admin');
  const { id } = useParams();
  const { user } = useAuth();
  const role = user?.role;
  const [bp, setBp] = useState(null);
  const [audit, setAudit] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [bpResp, auditResp] = await Promise.all([
          api.get(`/blueprints/${id}`),
          api.get(`/blueprints/${id}/audit`),
        ]);
        setBp(bpResp.data);
        setAudit(auditResp.data);
      } catch (e) {
        setError(translateError(e));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, reloadKey]);

  // A lifecycle change rewrites the state and appends an audit row: refetch both.
  const handleChanged = () => setReloadKey((k) => k + 1);

  if (loading) return <LoadingSpinner text={t('blueprintHistory.loading')} />;

  if (error) {
    return (
      <div className="p-6">
        <Card className="rounded-tile bg-[color-mix(in_srgb,var(--sy-tomato)_10%,transparent)] ring-1 ring-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)]">
          <CardContent className="py-4 text-sm text-sy-bad">{t('blueprintHistory.errorPrefix', { message: error })}</CardContent>
        </Card>
      </div>
    );
  }

  if (!bp) {
    return (
      <div className="p-6 text-sy-muted">{t('blueprintHistory.notFound')}</div>
    );
  }

  const stateKey = STATE_LABEL_KEYS[bp.approval_status];
  const stateLabel = stateKey
    ? t(`blueprintHistory.state.${stateKey}`)
    : (bp.approval_status || '').replace('_', ' ');

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        to="/admin/blueprints"
        className="inline-flex items-center gap-1.5 pointer-coarse:min-h-11 text-sm text-sy-muted hover:text-sy-text transition-colors"
      >
        {t('blueprintHistory.backToList')}
      </Link>

      {/* Page header */}
      <div>
        <PageHeader
          title={bp.role_title}
          subtitle={t('blueprintHistory.headerSubtitle', {
            code: bp.blueprint_code,
            version: bp.blueprint_version,
            state: stateLabel,
          })}
          glowColor="violet"
        />
      </div>

      {/* Lifecycle, quality, version diff, outcome weights (role-gated inside) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <BlueprintLifecyclePanel blueprint={bp} role={role} onChanged={handleChanged} />
        <div className="space-y-4">
          <BlueprintQualityPanel blueprintId={bp.id} role={role} />
          <BlueprintDiffPanel blueprint={bp} role={role} />
          <OutcomeWeightsPanel blueprintId={bp.id} role={role} />
        </div>
      </div>

      {/* Audit trail */}
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.005em] text-sy-text mb-3">
          {t('blueprintHistory.auditTrail.heading')}
          <span className="ms-2 text-sm font-normal text-sy-muted">{t('blueprintHistory.auditTrail.eventCount', { count: audit.length })}</span>
        </h2>

        {audit.length === 0 ? (
          <Card className="rounded-card border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)] ring-0">
            <CardContent className="py-6 text-sm text-sy-muted text-center">
              {t('blueprintHistory.auditTrail.empty')}
            </CardContent>
          </Card>
        ) : (
          <ol className="space-y-3">
            {audit.map((a, idx) => (
              <li key={a.id}>
                <Card className="rounded-tile border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)] ring-0 transition-colors hover:bg-sy-glass-2">
                  <CardContent className="py-4 px-5">
                    {/* Header row: transition + timestamp */}
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-xs rtl:text-[13px] text-sy-muted font-mono me-1">#{audit.length - idx}</span>
                        <StateLabel state={a.from_state} t={t} />
                        <span className="text-sy-muted">→</span>
                        <StateLabel state={a.to_state} t={t} />
                      </div>
                      <div className="text-xs rtl:text-[13px] text-sy-muted">
                        {new Date(a.created_at).toLocaleString(i18n.language)}
                      </div>
                    </div>

                    {/* Meta row: actor + BQ */}
                    <div className="flex items-center gap-4 text-xs rtl:text-[13px] text-sy-muted mb-2">
                      <span>
                        {t('blueprintHistory.auditTrail.actorLabel')} <code className="font-mono text-sy-text bg-sy-well px-1.5 rounded-md">{a.actor_id}</code>
                      </span>
                      {a.bq_at_transition != null && (
                        <span>
                          {t('blueprintHistory.auditTrail.bqAtTransition')}{' '}
                          <strong className="tabular-nums text-sy-text">{a.bq_at_transition.toFixed(3)}</strong>
                        </span>
                      )}
                    </div>

                    {/* Reason */}
                    {a.reason && (
                      <div className="text-sm text-sy-muted italic border-s-2 border-sy-line-2 ps-3 mt-2">
                        {reasonLabel(a.reason, t)}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
