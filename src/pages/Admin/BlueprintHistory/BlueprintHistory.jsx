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
  draft:        'text-zinc-400',
  under_review: 'text-sky-400',
  approved:     'text-emerald-400',
  validated:    'text-emerald-300',
  deprecated:   'text-orange-400',
  archived:     'text-zinc-500',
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
  const color = STATE_COLORS[state] || 'text-zinc-400';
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
        <Card className="bg-rose-400/10 border-rose-400/20">
          <CardContent className="py-4 text-sm text-rose-400">{t('blueprintHistory.errorPrefix', { message: error })}</CardContent>
        </Card>
      </div>
    );
  }

  if (!bp) {
    return (
      <div className="p-6 text-[var(--text-muted)]">{t('blueprintHistory.notFound')}</div>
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
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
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
        <h2 className="text-base font-semibold text-[var(--text-primary)] mb-3">
          {t('blueprintHistory.auditTrail.heading')}
          <span className="ms-2 text-sm font-normal text-[var(--text-muted)]">{t('blueprintHistory.auditTrail.eventCount', { count: audit.length })}</span>
        </h2>

        {audit.length === 0 ? (
          <Card className="bg-transparent border-[var(--divider)]">
            <CardContent className="py-6 text-sm text-[var(--text-muted)] text-center">
              {t('blueprintHistory.auditTrail.empty')}
            </CardContent>
          </Card>
        ) : (
          <ol className="space-y-3">
            {audit.map((a, idx) => (
              <li key={a.id}>
                <Card className="bg-transparent border-[var(--divider)] hover:border-violet-400/30 transition-colors">
                  <CardContent className="py-4 px-5">
                    {/* Header row: transition + timestamp */}
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-xs text-[var(--text-faint)] font-mono me-1">#{audit.length - idx}</span>
                        <StateLabel state={a.from_state} t={t} />
                        <span className="text-[var(--text-faint)]">→</span>
                        <StateLabel state={a.to_state} t={t} />
                      </div>
                      <div className="text-xs text-[var(--text-faint)]">
                        {new Date(a.created_at).toLocaleString(i18n.language)}
                      </div>
                    </div>

                    {/* Meta row: actor + BQ */}
                    <div className="flex items-center gap-4 text-xs text-[var(--text-muted)] mb-2">
                      <span>
                        {t('blueprintHistory.auditTrail.actorLabel')} <code className="font-mono text-[var(--text-primary)] bg-white/5 px-1 rounded">{a.actor_id}</code>
                      </span>
                      {a.bq_at_transition != null && (
                        <span>
                          {t('blueprintHistory.auditTrail.bqAtTransition')}{' '}
                          <strong className="text-[var(--text-primary)]">{a.bq_at_transition.toFixed(3)}</strong>
                        </span>
                      )}
                    </div>

                    {/* Reason */}
                    {a.reason && (
                      <div className="text-sm text-[var(--text-muted)] italic border-s-2 border-violet-400/30 ps-3 mt-2">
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
