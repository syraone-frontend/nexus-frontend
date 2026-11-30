/**
 * Report review queue — admin + governance.
 *
 * Lists the sessions whose reports the release gate is holding for human
 * review and lets the reviewer approve (release) or reject them.
 *
 * Held rows come from GET /reports (release fields on every row); the review
 * queue (GET /reports/review-queue) only adds trigger codes, because on some
 * backends it is empty or closed to governance. A decision is applied to
 * every held row of the session, so the candidate's copy is released with
 * the admin one.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api, { translateError } from '@/lib/http';
import { glossaryLabel } from '@/i18n/enumLabel';
import { formatDate } from '@/utils/formatDate';
import { getReviewQueue, groupHeldBySession } from '@/api/reportReview';
import { canReviewReports } from '@/lib/reportRelease';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import EmptyState from '@/components/common/EmptyState';
import ReportReviewActions from './ReportReviewActions';

export default function ReviewQueue() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation(['reports', 'glossary']);
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [queue, setQueue] = useState([]);
  const [queueForbidden, setQueueForbidden] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // limit/latest are ignored by backends that don't paginate the list
      const [list, q] = await Promise.all([
        api.get('/reports', { params: { limit: 500, latest: true } }),
        // A failed queue read falls back to listing every held row
        getReviewQueue().catch(() => ({ items: [], forbidden: true })),
      ]);
      setReports(Array.isArray(list.data) ? list.data : []);
      setQueue(q.items || []);
      setQueueForbidden(Boolean(q.forbidden));
    } catch (err) {
      setError(translateError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const groups = useMemo(
    () => groupHeldBySession(reports, queue, { queueAuthoritative: !queueForbidden }),
    [reports, queue, queueForbidden],
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t('review.heading')}
        subtitle={t(user?.role === 'assessor' ? 'review.subtitleAssessor' : 'review.subtitle')} />

      {error && (
        <div role="alert" className="rounded-[14px] border border-sy-bad/25 bg-sy-bad/10 px-3 py-2.5 text-sm text-sy-bad">{error}</div>
      )}

      {queueForbidden && !loading && (
        <p className="text-xs text-[color-mix(in_srgb,var(--sy-muted)_68%,var(--sy-text))]" role="note">{t('review.queueForbidden')}</p>
      )}

      {loading ? (
        <LoadingSpinner text={t('review.loading')} />
      ) : groups.length === 0 ? (
        <EmptyState icon="◎" title={t('review.emptyTitle')} description={t('review.emptyDescription')} />
      ) : (
        <ul className="space-y-4" aria-label={t('review.heading')}>
          {groups.map((g) => (
            <li key={g.session_id} className="glass-card rounded-[26px] p-5" data-testid="review-row"
              // Held for review = butter (index.css .glass-card outranks utilities, hence inline)
              style={{ borderInlineStart: '4px solid var(--sy-butter)', background: 'color-mix(in srgb, var(--sy-butter) 9%, var(--sy-glass))' }}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-sy-text truncate">{g.subject_name || g.subject_email || g.session_id.slice(0, 8)}</p>
                  {g.subject_email && g.subject_name && (
                    <p className="text-xs text-[color-mix(in_srgb,var(--sy-muted)_68%,var(--sy-text))] font-mono truncate">{g.subject_email}</p>
                  )}
                  <p className="text-xs text-[color-mix(in_srgb,var(--sy-muted)_68%,var(--sy-text))] mt-1">
                    {g.use_case ? glossaryLabel(t, 'useCase', g.use_case) : '—'}
                    {' · '}
                    {g.validity_state ? glossaryLabel(t, 'validityState', g.validity_state) : '—'}
                    {' · '}
                    {formatDate(g.generated_at, i18n.language)}
                  </p>
                  <p className="text-xs text-[color-mix(in_srgb,var(--sy-muted)_68%,var(--sy-text))] mt-1">
                    {t('review.audiences')}{' '}
                    {g.audiences.map((a) => t(`allReports.audience.${a}`, { defaultValue: a })).join(', ')}
                  </p>
                  {g.codes.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {g.codes.map((c) => (
                        <span key={c} className="inline-flex rounded-full border border-sy-butter/50 bg-sy-butter/20 px-2 py-0.5 text-[11px] font-semibold text-sy-text">
                          {glossaryLabel(t, 'reportFlag', c)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="text-xs font-semibold text-sy-text underline-offset-2 hover:underline max-sm:min-h-11 max-sm:px-2"
                  onClick={() => navigate(`/reports/${g.session_id}/admin`)}
                >
                  {t('review.openReport')}
                </button>
              </div>
              {(g.can_decide ?? canReviewReports(user?.role, g)) ? (
                <div className="mt-4 max-w-xl">
                  <ReportReviewActions reportIds={g.report_ids} onDone={load} />
                </div>
              ) : (
                // BUG-55: an assessor sees their candidates' hiring-support
                // reports but governance decides them (PRD 9.11).
                <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-sy-butter/20 px-2.5 py-0.5 text-xs font-semibold text-[color-mix(in_srgb,var(--sy-butter-ink)_78%,var(--sy-text))] before:size-[7px] before:rounded-full before:bg-sy-butter before:content-['']"
                  data-testid="awaiting-governance">
                  {t('review.awaitingGovernance')}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
