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

// Filled primary action (Start / Resume). The default Button variant's
// `bg-primary` resolves to nothing under the dark `.deep-space` theme, where
// --primary is a bare HSL triplet, leaving dark text on a dark card. The
// --nr-primary-* / --nr-on-primary pair is a real colour in every theme
// (~9:1 dark, ~7:1 light — WCAG AA).
const PRIMARY_ACTION_CLASSES = [
  'min-h-9 px-4 font-semibold',
  'bg-[var(--nr-primary-dark)] text-[var(--nr-on-primary)]',
  'shadow-[0_0_16px_color-mix(in_srgb,var(--nr-primary-dark)_35%,transparent)]',
  'hover:bg-[var(--nr-primary-deep)] hover:shadow-[0_0_24px_color-mix(in_srgb,var(--nr-primary-dark)_50%,transparent)]',
  'active:bg-[var(--nr-primary-deep)] active:brightness-95',
  'focus-visible:ring-3 focus-visible:ring-[var(--nr-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card)]',
].join(' ');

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
        <div className="p-3 rounded-lg bg-rose-400/10 border border-rose-400/20 text-sm text-rose-400 max-w-md mx-auto">
          {error}
        </div>
        <Button variant="outline" onClick={() => window.location.reload()} className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent">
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
        <Card className="bg-transparent border-[var(--divider)]">
          <CardHeader className="border-b border-[var(--divider)]">
            <CardTitle className="text-[var(--text-primary)] text-base">{t('candidate.availableTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="py-8">
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-xl bg-transparent border border-[var(--divider)] flex items-center justify-center mb-3">
                <span className="text-xl text-[var(--text-mute2)]">{"◈"}</span>
              </div>
              <p className="text-sm text-[var(--text-faint)] max-w-md">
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
              <Card key={session.id || session.session_id}>
                <CardContent className="py-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-2 mb-1">
                        {assessmentName ? (
                          <h3 dir="auto" title={assessmentName} className="font-medium text-sm min-w-0 break-words line-clamp-2">
                            {assessmentName}
                          </h3>
                        ) : (
                          <h3 className="font-medium text-sm min-w-0 italic text-muted-foreground">
                            {t('candidate.assessmentNameUnavailable')}
                          </h3>
                        )}
                        <Badge variant={variant} className="shrink-0">{statusLabel}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mb-2">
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
                          className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden"
                        >
                          {/* Theme-safe fill: `bg-primary` is transparent under .deep-space
                              (--primary is a bare HSL triplet there), so the bar never filled. */}
                          <div
                            data-testid="progress-fill"
                            className="h-full bg-[var(--nr-primary-dark)] rounded-full transition-[width] duration-300"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground w-10 text-right">{percent}%</span>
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
