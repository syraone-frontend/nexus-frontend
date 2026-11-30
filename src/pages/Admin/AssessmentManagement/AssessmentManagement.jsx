/**
 * AssessmentManagement.jsx
 * Admin page: browse all assessments, expand to see users, view/generate reports.
 */
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { triggerScoringAllowingConflict, generateSessionReports } from '@/lib/scoringActions';
import { listUsers } from '@/api/users';
import { toast } from '@/store/toastStore';
import { getPdfDomains, downloadReportPdf } from '@/api/reports';
import { normalizeLanguage } from '@/api/userPreferences';
import { Button } from '@/components/ui/button';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import { AM_FILTER_SCHEMA, AM_DEFAULTS, filterAssessments } from './assessmentFilters';
import * as sy from '../common/syStyles';

function PdfDropdown({ reportId, onDownload, t }) {
  const [open, setOpen] = useState(false);
  const [domains, setDomains] = useState(null);

  useEffect(() => {
    if (open && domains === null) {
      getPdfDomains(reportId)
        .then(setDomains)
        .catch(() => setDomains([]));
    }
  }, [open, reportId, domains]);

  return (
    <div className="relative inline-block">
      <Button size="sm" variant="outline"
        className={sy.BTN_GHOST_SM}
        onClick={() => setOpen(!open)}>
        {t('assessmentManagement.reports.pdfTrigger')} ▾
      </Button>
      {open && (
        <div
          onMouseLeave={() => setOpen(false)}
          className={`absolute end-0 top-[calc(100%+6px)] z-50 min-w-[220px] max-w-[360px] ${sy.POPOVER}`}
          style={{ animation: 'fadeIn .15s ease-out' }}>
          <button onClick={() => { onDownload(reportId); setOpen(false); }}
            className={sy.MENU_ITEM}>
            {t('assessmentManagement.reports.fullReport')}
          </button>
          <div className="my-1 h-px bg-[var(--sy-line)]" />
          <div className="section-label rtl:!text-[13px] px-3 pt-1 pb-0.5">
            {t('assessmentManagement.reports.perDomain')}
          </div>
          {domains === null ? (
            <div className="px-3 py-1.5 text-[12px] rtl:text-[13.5px] text-[var(--sy-muted)]">{t('assessmentManagement.reports.loadingDomains')}</div>
          ) : domains.length === 0 ? (
            <div className="px-3 py-1.5 text-[12px] rtl:text-[13.5px] text-[var(--sy-muted)]">{t('assessmentManagement.reports.noDomains')}</div>
          ) : domains.map(d => (
            <button key={d.id} onClick={() => { onDownload(reportId, d.id); setOpen(false); }}
              className={`${sy.MENU_ITEM} font-medium`}>
              <span className="min-w-[26px] font-bold tabular-nums text-[var(--sy-text)]">{d.id}</span>
              {d.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Session status → Syra tone (DESIGN §9.5).
const STATUS_STYLES = {
  completed: 'good',
  in_progress: 'pine',
  paused: 'butter',
  expired: 'faint',
  voided: 'faint',
  not_started: 'faint',
};

const REPORTABLE_STATUSES = new Set(['completed', 'expired', 'voided']);

// Map snake_case session.status -> camelCase glossary key.
function statusKey(status) {
  if (!status) return 'notStarted';
  return status.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

function StatusPill({ status, t }) {
  const s = STATUS_STYLES[status] || STATUS_STYLES.not_started;
  const label = t(`glossary:sessionStatus.${statusKey(status)}`, { defaultValue: (status || '').replace('_', ' ') });
  return (
    <span className={sy.STATUS}>
      <span aria-hidden className={sy.DOT} style={sy.dot(s)} />
      {label}
    </span>
  );
}

function timeAgo(dateStr, tCommon) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return tCommon('timeAgo.justNow');
  if (mins < 60) return tCommon('timeAgo.minutesAgo', { count: mins });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return tCommon('timeAgo.hoursAgo', { count: hrs });
  const days = Math.floor(hrs / 24);
  return tCommon('timeAgo.daysAgo', { count: days });
}

export default function AssessmentManagement() {
  const { t, i18n } = useTranslation(['admin', 'common', 'glossary']);
  const reportLanguage = normalizeLanguage(localStorage.getItem('lang') || i18n.language);
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [users, setUsers] = useState({});
  const [reports, setReports] = useState({});
  const [loading, setLoading] = useState(true);
  const [expandedSession, setExpandedSession] = useState(null);
  const [loadingReports, setLoadingReports] = useState({});
  const [scoringSession, setScoringSession] = useState(null);
  const [generatingReport, setGeneratingReport] = useState(null);
  const filters = useFilters({ defaults: AM_DEFAULTS });

  useEffect(() => {
    async function load() {
      try {
        const [sessResp, userResp] = await Promise.all([
          api.get('/sessions/admin/all'),
          listUsers(),
        ]);
        setSessions(sessResp.data || []);
        const userMap = {};
        for (const u of userResp) {
          userMap[u.id] = u;
        }
        setUsers(userMap);
      } catch (e) {
        console.error('Failed to load:', e);
      }
      setLoading(false);
    }
    load();
  }, []);

  async function loadReportsForSession(sessionId) {
    if (reports[sessionId]) return;
    setLoadingReports(prev => ({ ...prev, [sessionId]: true }));
    try {
      const resp = await api.get(`/reports/session/${sessionId}?language=${reportLanguage}`);
      setReports(prev => ({ ...prev, [sessionId]: resp.data || [] }));
    } catch {
      setReports(prev => ({ ...prev, [sessionId]: [] }));
    }
    setLoadingReports(prev => ({ ...prev, [sessionId]: false }));
  }

  function toggleExpand(sessionId) {
    if (expandedSession === sessionId) {
      setExpandedSession(null);
    } else {
      setExpandedSession(sessionId);
      loadReportsForSession(sessionId);
    }
  }

  async function reloadReports(sessionId) {
    const resp = await api.get(`/reports/session/${sessionId}?language=${reportLanguage}`);
    setReports(prev => ({ ...prev, [sessionId]: resp.data || [] }));
  }

  // Generate, then tell the user about audiences that failed (200 with
  // `ok: false` items). A total failure is a 502 and lands in the caller's catch.
  async function generateAndReport(sessionId) {
    const { failed } = await generateSessionReports(sessionId, reportLanguage);
    if (failed.length > 0) {
      toast.error(t('assessmentManagement.reports.partialFailure', {
        audiences: failed.map((f) => f.audience).filter(Boolean).join(', '),
      }));
    }
    await reloadReports(sessionId);
  }

  async function handleTriggerScoring(sessionId) {
    setScoringSession(sessionId);
    try {
      // 409 means the session is already scored (completion scores it), so
      // go straight on to generating reports.
      await triggerScoringAllowingConflict(sessionId);
      await generateAndReport(sessionId);
    } catch (e) {
      toast.error(translateError(e));
    }
    setScoringSession(null);
  }

  async function handleGenerateReport(sessionId) {
    setGeneratingReport(sessionId);
    try {
      await generateAndReport(sessionId);
    } catch (e) {
      toast.error(translateError(e));
    }
    setGeneratingReport(null);
  }

  async function handleDownloadPdf(reportId, domain) {
    try {
      const domSlug = domain ? `-${domain}` : '';
      await downloadReportPdf(reportId, { domain, filename: `nexus-report${domSlug}-${reportId.slice(0, 8)}.pdf` });
    } catch {
      toast.error(t('assessmentManagement.reports.downloadFailed'));
    }
  }

  // Enrich sessions with candidate name/email for filtering
  const enriched = useMemo(
    () => sessions.map((s) => ({ ...s, _name: users[s.user_id]?.full_name, _email: users[s.user_id]?.email })),
    [sessions, users]
  );
  const filtered = useMemo(() => filterAssessments(enriched, filters.values), [enriched, filters.values]);

  // Stats
  const stats = {
    total: sessions.length,
    completed: sessions.filter(s => REPORTABLE_STATUSES.has(s.status)).length,
    in_progress: sessions.filter(s => s.status === 'in_progress').length,
    pending: sessions.filter(s => s.status === 'not_started').length,
  };

  if (loading) return <LoadingSpinner text={t('assessmentManagement.loading')} />;

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="relative">
        <div className="relative">
          <p className="section-label rtl:!text-[13px] mb-2">{t('assessmentManagement.administration')}</p>
          <h1 className={sy.PAGE_TITLE}>{t('assessmentManagement.title')}</h1>
          <p className={sy.PAGE_SUB}>{t('assessmentManagement.subtitle')}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { key: 'total', label: t('assessmentManagement.stats.total'), value: stats.total, color: sy.TONE.ink },
          { key: 'completed', label: t('assessmentManagement.stats.completed'), value: stats.completed, color: sy.TONE.good },
          { key: 'inProgress', label: t('assessmentManagement.stats.inProgress'), value: stats.in_progress, color: sy.TONE.pine },
          { key: 'pending', label: t('assessmentManagement.stats.pending'), value: stats.pending, color: sy.TONE.faint },
        ].map(stat => (
          <div key={stat.key} className={`${sy.TILE} p-4`}>
            <p className="flex items-center gap-2 text-[12.5px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)]"><span aria-hidden className={sy.DOT} style={{ background: stat.color }} />{stat.label}</p>
            <p className={`${sy.STAT_VALUE} mt-1.5`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <FilterBar schema={AM_FILTER_SCHEMA} filters={filters} t={t} shown={filtered.length} total={sessions.length} />

      {/* Session List */}
      <div className="space-y-2">
        {filtered.map(session => {
          const user = users[session.user_id];
          const isExpanded = expandedSession === session.id;
          const sessionReports = reports[session.id] || [];
          const isLoadingReports = loadingReports[session.id];

          return (
            <div key={session.id} className={`${sy.TILE} overflow-hidden`}>
              {/* Session Row */}
              <button
                onClick={() => toggleExpand(session.id)}
                className="w-full flex items-center gap-4 p-4 text-start hover:bg-[var(--sy-well)] transition-colors"
              >
                {/* Expand arrow */}
                <svg className={`w-4 h-4 text-[var(--sy-muted)] transition-transform rtl:-scale-x-100 ${isExpanded ? 'rotate-90' : ''}`}
                  fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>

                {/* User info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-xs rtl:text-[13px] font-bold bg-[var(--sy-well)] text-[var(--sy-text)]">
                      {(user?.full_name || '?')[0].toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--sy-text)] truncate">{user?.full_name || t('assessmentManagement.session.unknownUser')}</p>
                      <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)] truncate">{user?.email || session.user_id.slice(0, 8)}</p>
                    </div>
                  </div>
                </div>

                {/* Use case */}
                <span className={`hidden md:inline-flex ${sy.BADGE.plain}`}>
                  {session.use_case === 'developmental'
                    ? t('assessmentManagement.useCase.developmental')
                    : t('assessmentManagement.useCase.hiringSupport')}
                </span>

                {/* Progress */}
                <div className="hidden sm:flex items-center gap-2 w-24">
                  <div className={`flex-1 ${sy.METER_TRACK}`}>
                    <div className={sy.METER_FILL} style={{
                      width: `${(session.completion_ratio || 0) * 100}%`,
                      backgroundColor: session.status === 'completed' ? sy.TONE.good : sy.TONE.pine
                    }} />
                  </div>
                  <span className="text-[11px] rtl:text-[12.5px] tabular-nums text-[var(--sy-muted)]">{Math.round((session.completion_ratio || 0) * 100)}%</span>
                </div>

                {/* Status */}
                <StatusPill status={session.status} t={t} />

                {/* Time */}
                <span className="hidden lg:inline text-xs rtl:text-[13px] tabular-nums text-[var(--sy-muted)] w-16 text-end">
                  {timeAgo(session.last_activity || session.completed_at || session.started_at, (k, opts) => t(`common:${k}`, opts))}
                </span>
              </button>

              {/* Expanded Detail */}
              {isExpanded && (
                <div className="border-t border-[color:var(--sy-line)] bg-[var(--sy-well)] px-6 py-5 space-y-4">
                  {/* Session details */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs rtl:text-[13px]">
                    <div>
                      <p className="section-label rtl:!text-[13px] mb-1">{t('assessmentManagement.session.sessionId')}</p>
                      <p className="font-mono text-[var(--sy-muted)]">{session.id.slice(0, 12)}...</p>
                    </div>
                    <div>
                      <p className="section-label rtl:!text-[13px] mb-1">{t('assessmentManagement.session.items')}</p>
                      <p className="tabular-nums text-[var(--sy-text)]">{session.answered_items} / {session.total_items}</p>
                    </div>
                    <div>
                      <p className="section-label rtl:!text-[13px] mb-1">{t('assessmentManagement.session.condition')}</p>
                      <p className="text-[var(--sy-text)]">{t('assessmentManagement.session.moduleOrder', { condition: session.counterbalance_condition })}</p>
                    </div>
                    <div>
                      <p className="section-label rtl:!text-[13px] mb-1">{t('assessmentManagement.session.completed')}</p>
                      <p className="text-[var(--sy-text)]">{session.completed_at ? new Date(session.completed_at).toLocaleString() : '—'}</p>
                    </div>
                  </div>

                  {/* Reports section */}
                  <div>
                    <p className={`${sy.CARD_TITLE} mb-3`}>{t('assessmentManagement.reports.heading')}</p>

                    {isLoadingReports && (
                      <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)] animate-pulse">{t('assessmentManagement.reports.loading')}</p>
                    )}

                    {!isLoadingReports && sessionReports.length === 0 && REPORTABLE_STATUSES.has(session.status) && (
                      <div className="flex items-center gap-3">
                        <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)]">{t('assessmentManagement.reports.noReportsCompleted')}</p>
                        <Button size="sm" onClick={() => handleGenerateReport(session.id)}
                          disabled={generatingReport === session.id}
                          className={sy.BTN_INK_SM}>
                          {generatingReport === session.id ? t('assessmentManagement.reports.generating') : t('assessmentManagement.reports.generate')}
                        </Button>
                      </div>
                    )}

                    {!isLoadingReports && sessionReports.length === 0 && !REPORTABLE_STATUSES.has(session.status) && (
                      <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)]">{t('assessmentManagement.reports.noReportsPending')}</p>
                    )}

                    {sessionReports.length > 0 && (
                      <div className="space-y-2">
                        {sessionReports.map(report => (
                          <div key={report.id} className="flex items-center justify-between gap-3 p-3 rounded-[16px] border border-[color:var(--sy-rim)] bg-[var(--sy-glass)]">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center bg-[var(--sy-well)]">
                                <svg className="w-4 h-4 text-[var(--sy-text)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                                </svg>
                              </div>
                              <div>
                                <p className="text-sm font-semibold text-[var(--sy-text)] capitalize">{t('assessmentManagement.reports.audienceReport', { audience: report.audience_type })}</p>
                                <p className="text-[12px] rtl:text-[13.5px] text-[var(--sy-muted)]">
                                  {report.validity_state} · {report.generated_at ? new Date(report.generated_at).toLocaleString() : ''}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button size="sm" variant="outline"
                                className={sy.BTN_GHOST_SM}
                                onClick={() => navigate(`/reports/${session.id}/${report.audience_type}`)}>
                                {t('assessmentManagement.reports.view')}
                              </Button>
                              <PdfDropdown reportId={report.id} onDownload={handleDownloadPdf} t={t} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Scoring action for terminal sessions without reports */}
                    {REPORTABLE_STATUSES.has(session.status) && sessionReports.length === 0 && (
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" onClick={() => handleTriggerScoring(session.id)}
                          disabled={scoringSession === session.id}
                          className={sy.BTN_GHOST_SM}>
                          {scoringSession === session.id ? t('assessmentManagement.reports.scoring') : t('assessmentManagement.reports.scoreAndGenerate')}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="text-center py-12">
            <p className="text-sm text-[var(--sy-muted)]">{t('assessmentManagement.noResults')}</p>
          </div>
        )}
      </div>
    </div>
  );
}
