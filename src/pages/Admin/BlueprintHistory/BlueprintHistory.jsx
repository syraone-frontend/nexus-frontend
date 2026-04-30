/**
 * BlueprintHistory.jsx
 * Audit-trail page for a single role blueprint.
 * Route: /admin/blueprints/:id/history
 */

import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';

import { Card, CardContent } from '@/components/ui/card';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';

const STATE_COLORS = {
  draft:        'text-zinc-400',
  under_review: 'text-sky-400',
  approved:     'text-emerald-400',
  validated:    'text-emerald-300',
  deprecated:   'text-orange-400',
  archived:     'text-zinc-500',
};

function StateLabel({ state }) {
  const color = STATE_COLORS[state] || 'text-zinc-400';
  return (
    <span className={`font-semibold capitalize ${color}`}>
      {state ? state.replace('_', ' ') : '(initial)'}
    </span>
  );
}

export default function BlueprintHistory() {
  const { t } = useTranslation('admin');
  // TODO(i18n): Audit trail body strings, state labels, and back-link copy still hardcoded.
  const { id } = useParams();
  const [bp, setBp] = useState(null);
  const [audit, setAudit] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const [bpResp, auditResp] = await Promise.all([
          api.get(`/blueprints/${id}`),
          api.get(`/blueprints/${id}/audit`),
        ]);
        setBp(bpResp.data);
        setAudit(auditResp.data);
      } catch (e) {
        setError(e.response?.data?.detail || e.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  if (loading) return <LoadingSpinner text="Loading audit trail…" />;

  if (error) {
    return (
      <div className="p-6">
        <Card className="bg-rose-400/10 border-rose-400/20">
          <CardContent className="py-4 text-sm text-rose-400">Error: {error}</CardContent>
        </Card>
      </div>
    );
  }

  if (!bp) {
    return (
      <div className="p-6 text-[var(--text-muted)]">Assessment not found.</div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link
        to="/admin/blueprints"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
      >
        ← Back to assessments
      </Link>

      {/* Page header */}
      <div>
        <PageHeader
          title={bp.role_title}
          subtitle={`${bp.blueprint_code} · v${bp.blueprint_version} · current state: ${(bp.approval_status || '').replace('_', ' ')}`}
          glowColor="violet"
        />
      </div>

      {/* Audit trail */}
      <div>
        <h2 className="text-base font-semibold text-[var(--text-primary)] mb-3">
          Audit Trail
          <span className="ml-2 text-sm font-normal text-[var(--text-muted)]">({audit.length} events)</span>
        </h2>

        {audit.length === 0 ? (
          <Card className="bg-transparent border-[var(--divider)]">
            <CardContent className="py-6 text-sm text-[var(--text-muted)] text-center">
              No audit rows recorded yet.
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
                        <span className="text-xs text-[var(--text-faint)] font-mono mr-1">#{audit.length - idx}</span>
                        <StateLabel state={a.from_state} />
                        <span className="text-[var(--text-faint)]">→</span>
                        <StateLabel state={a.to_state} />
                      </div>
                      <div className="text-xs text-[var(--text-faint)]">
                        {new Date(a.created_at).toLocaleString()}
                      </div>
                    </div>

                    {/* Meta row: actor + BQ */}
                    <div className="flex items-center gap-4 text-xs text-[var(--text-muted)] mb-2">
                      <span>
                        Actor: <code className="font-mono text-[var(--text-primary)] bg-white/5 px-1 rounded">{a.actor_id}</code>
                      </span>
                      {a.bq_at_transition != null && (
                        <span>
                          BQ at transition:{' '}
                          <strong className="text-[var(--text-primary)]">{a.bq_at_transition.toFixed(3)}</strong>
                        </span>
                      )}
                    </div>

                    {/* Reason */}
                    {a.reason && (
                      <div className="text-sm text-[var(--text-muted)] italic border-l-2 border-violet-400/30 pl-3 mt-2">
                        {a.reason}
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
