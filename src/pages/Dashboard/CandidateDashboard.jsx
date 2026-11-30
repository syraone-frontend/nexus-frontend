import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import EmptyState from '@/components/common/EmptyState';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import { CAND_SESSIONS_FILTER_SCHEMA, CAND_SESSION_DEFAULTS, filterCandidateSessions } from './candidateSessionFilters';
import { useAuth } from '@/hooks/useAuth';
import { defaultAudienceForRole } from '@/lib/reportAudience';
import { sessionAssessmentName } from '@/lib/sessionAssessmentName';

// Backend session.status is snake_case (e.g. "in_progress", "not_started")
// while the glossary keys are camelCase. Normalize for `glossary:sessionStatus.*`.
function snakeToCamel(s) {
  if (!s || typeof s !== 'string') return s;
  return s.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

const STATUS_VARIANTS = {
  not_started: 'secondary',
  in_progress: 'default',
  paused: 'outline',
  completed: 'secondary',
  expired: 'destructive',
  voided: 'destructive',
};

const REPORTABLE_STATUSES = new Set(['completed', 'expired', 'voided']);

// Filled primary action (Start / Resume): the ink pill (DESIGN §9.1). Ink and
// on-ink are real colours in both themes (ink inverts to paper in dark).
const PRIMARY_ACTION_CLASSES = [
  'h-11 min-w-11 rounded-full px-5 text-[13.5px] font-semibold border-transparent',
  'bg-[var(--sy-ink)] text-[var(--sy-on-ink)]',
  'hover:bg-[var(--sy-ink)] hover:brightness-[1.15] dark:hover:brightness-[.92]',
  'active:bg-[var(--sy-ink)] active:brightness-95',
  'focus-visible:ring-2 focus-visible:ring-[var(--sy-text)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sy-bg)]',
].join(' ');

// Secondary (View report): ghost pill.
const SECONDARY_ACTION_CLASSES = 'h-11 rounded-full px-5 text-[13.5px] font-semibold border border-[var(--sy-line-2)] bg-[var(--sy-glass)] text-[var(--sy-text)] hover:bg-[var(--sy-glass-2)] hover:text-[var(--sy-text)]';

export default function CandidateDashboard() {
  const { user } = useAuth();
  // Open the report audience this role may see (lib/reportAudience)
  const reportAudience = defaultAudienceForRole(user?.role);
  const { t, i18n } = useTranslation(['dashboard', 'glossary']);
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const filters = useFilters({ defaults: CAND_SESSION_DEFAULTS });
  const visibleSessions = useMemo(
    () => filterCandidateSessions(sessions, filters.values),
    [sessions, filters.values]
  );

  useEffect(() => {
    async function loadSessions() {
      try {
        const resp = await api.get('/sessions/my/sessions');
        setSessions(resp.data || []);
      } catch (err) {
        setError(translateError(err) || t('candidate.loadError'));
      } finally {
        setLoading(false);
      }
    }
    loadSessions();
  }, [t]);

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    const localeTag = i18n.language === 'ar' ? 'ar-EG' : 'en-US';
    return new Date(dateStr).toLocaleDateString(localeTag, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // 0–100 integer; clamped so a bad ratio can't overflow the bar or show "NaN%".
  const getCompletionPercent = (session) => {
    let ratio = 0;
    if (session.completion_ratio != null) ratio = Number(session.completion_ratio);
    else if (session.modules_completed != null && session.total_modules) {
      ratio = session.modules_completed / session.total_modules;
    }
    if (!Number.isFinite(ratio)) return 0;
    return Math.min(100, Math.max(0, Math.round(ratio * 100)));
  };

  if (loading) {
    return <LoadingSpinner text={t('candidate.loading')} />;
  }

  if (error) {
    return (
      <div className="space-y-4 text-center py-16">
        <div className="p-4 rounded-[14px] bg-[color-mix(in_srgb,var(--sy-tomato)_8%,transparent)] border border-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)] text-sm font-semibold text-[var(--sy-bad)] max-w-md mx-auto">
          {error}
        </div>
        <Button variant="outline" onClick={() => window.location.reload()} className={SECONDARY_ACTION_CLASSES}>
          {t('candidate.retry')}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('candidate.title')} subtitle={t('candidate.subtitle')} glowColor="emerald" />

      {/* Available Assessments placeholder */}
      {sessions.length === 0 && (
        <Card className="glass-card ring-0 py-0 gap-0">
          <CardHeader className="border-b border-[var(--sy-line)] px-5 py-4">
            <CardTitle className="text-[var(--sy-text)] text-[15px] font-semibold tracking-[-0.005em]">{t('candidate.availableTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="py-8">
            <div className="flex flex-col items-center text-center">
              <div className="flex items-center justify-center mb-3">
                <span aria-hidden="true" className="text-[28px] leading-none text-[var(--sy-muted)] opacity-70">{"◈"}</span>
              </div>
              <p className="text-[13px] text-[var(--sy-muted)] max-w-md">
                {t('candidate.availableHelp')}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {sessions.length === 0 ? (
        <EmptyState icon="◈" title={t('candidate.emptyTitle')} description={t('candidate.emptyDescription')} />
      ) : (
        <>
          <FilterBar
            schema={CAND_SESSIONS_FILTER_SCHEMA}
            filters={filters}
            t={t}
            shown={visibleSessions.length}
            total={sessions.length}
          />
          {visibleSessions.length === 0 ? (
            <EmptyState
              icon="◈"
              title={t('candidate.noMatchTitle', { defaultValue: 'No assessments match' })}
              description={t('candidate.noMatchDescription', { defaultValue: 'Try a different status.' })}
            />
          ) : (
        <div className="grid gap-4">
          {visibleSessions.map((session) => {
            const rawStatus = session.status || 'not_started';
            const variant = STATUS_VARIANTS[rawStatus] || 'secondary';
            const statusLabel = t(`glossary:sessionStatus.${snakeToCamel(rawStatus)}`, { defaultValue: rawStatus });
            const useCaseLabel = session.use_case
              ? t(`glossary:useCase.${snakeToCamel(session.use_case)}`, { defaultValue: session.use_case })
              : null;
            const assessmentName = sessionAssessmentName(session);
            const percent = getCompletionPercent(session);
            const canResume = ['in_progress', 'paused', 'not_started'].includes(rawStatus);

            return (
              <Card key={session.id || session.session_id} className="glass-card ring-0 py-0">
                <CardContent className="px-5 py-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-2 mb-1">
                        {assessmentName ? (
                          <h3 dir="auto" title={assessmentName} className="font-semibold text-[15px] tracking-[-0.005em] text-[var(--sy-text)] min-w-0 break-words line-clamp-2">
                            {assessmentName}
                          </h3>
                        ) : (
                          <h3 className="font-semibold text-[15px] min-w-0 italic text-[var(--sy-muted)]">
                            {t('candidate.assessmentNameUnavailable')}
                          </h3>
                        )}
                        <Badge variant={variant} className="shrink-0">{statusLabel}</Badge>
                      </div>
                      <p className="text-[12.5px] text-[var(--sy-muted)] mb-2">
                        {useCaseLabel && (
                          <span>{useCaseLabel}</span>
                        )}
                        {session.started_at && (
                          <span> — {t('candidate.startedAt', { date: formatDate(session.started_at) })}</span>
                        )}
                      </p>
                      {/* Progress bar */}
                      <div className="flex items-center gap-2">
                        <div
                          role="progressbar"
                          aria-valuenow={percent}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={t('candidate.progressLabel', { defaultValue: 'Assessment progress' })}
                          className="flex-1 h-2 bg-[var(--sy-well)] rounded-full overflow-hidden"
                        >
                          {/* Static fill (no width animation, DESIGN §9.8); pine = in progress,
                              from a token that has a light and a dark value. */}
                          <div
                            data-testid="progress-fill"
                            className="h-full bg-[var(--sy-pine-line)] rounded-full"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-[var(--sy-muted)] w-10 text-end tabular-nums">{percent}%</span>
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      {canResume && (
                        <Button
                          size="sm"
                          className={PRIMARY_ACTION_CLASSES}
                          onClick={() => navigate(`/assessment/${session.id || session.session_id}`)}
                        >
                          {rawStatus === 'not_started' ? t('candidate.actions.start') : t('candidate.actions.resume')}
                        </Button>
                      )}
                      {REPORTABLE_STATUSES.has(rawStatus) && (
                        <Button
                          variant="outline"
                          size="sm"
                          className={SECONDARY_ACTION_CLASSES}
                          onClick={() => navigate(`/reports/${session.id || session.session_id}/${reportAudience}`)}
                        >
                          {t('candidate.actions.viewReport')}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
          )}
        </>
      )}
    </div>
  );
}
