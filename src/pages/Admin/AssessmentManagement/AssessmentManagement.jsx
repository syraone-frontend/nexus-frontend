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

const GOLD = '#2DB4A5';
const CARD_BG = 'var(--surface-base)';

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
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <Button size="sm" variant="outline"
        className="text-xs border-[#2DB4A5]/20 hover:bg-[#2DB4A5]/10"
        style={{ color: GOLD }}
        onClick={() => setOpen(!open)}>
        {t('assessmentManagement.reports.pdfTrigger')} ▾
      </Button>
      {open && (
        <div
          onMouseLeave={() => setOpen(false)}
          style={{
            position: 'absolute', right: 0, top: 'calc(100% + 4px)',
            minWidth: 220, background: 'var(--surface-card, #1a1c24)',
            border: '1px solid var(--divider, rgba(255,255,255,0.1))',
            boxShadow: '0 12px 32px rgba(0,0,0,0.4)',
            zIndex: 50, padding: '4px 0',
            animation: 'fadeIn .15s ease-out',
          }}>
          <button onClick={() => { onDownload(reportId); setOpen(false); }}
            style={{
              display: 'block', width: '100%', padding: '8px 14px', textAlign: 'left',
              background: 'none', border: 'none', color: GOLD, fontSize: 12,
              fontWeight: 600, cursor: 'pointer',
            }}
            onMouseOver={e => e.target.style.background = 'rgba(45,180,165,0.1)'}
            onMouseOut={e => e.target.style.background = 'none'}>
            {t('assessmentManagement.reports.fullReport')}
          </button>
          <div style={{ height: 1, background: 'var(--divider, rgba(255,255,255,0.08))', margin: '2px 0' }} />
          <div style={{ padding: '4px 14px 2px', fontSize: 9, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-faint, #555)' }}>
            {t('assessmentManagement.reports.perDomain')}
          </div>
          {domains === null ? (
            <div style={{ padding: '6px 14px', fontSize: 11, color: 'var(--text-faint, #555)' }}>{t('assessmentManagement.reports.loadingDomains')}</div>
          ) : domains.length === 0 ? (
            <div style={{ padding: '6px 14px', fontSize: 11, color: 'var(--text-faint, #555)' }}>{t('assessmentManagement.reports.noDomains')}</div>
          ) : domains.map(d => (
            <button key={d.id} onClick={() => { onDownload(reportId, d.id); setOpen(false); }}
              style={{
                display: 'flex', gap: 8, alignItems: 'center', width: '100%',
                padding: '7px 14px', background: 'none', border: 'none',
                color: 'var(--text-primary, #eee)', fontSize: 12, cursor: 'pointer',
                textAlign: 'left',
              }}
              onMouseOver={e => e.target.style.background = 'rgba(45,180,165,0.1)'}
              onMouseOut={e => e.target.style.background = 'none'}>
              <span style={{ color: GOLD, fontWeight: 600, minWidth: 26 }}>{d.id}</span>
              {d.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const STATUS_STYLES = {
  completed: { bg: 'bg-emerald-400/10', text: 'text-emerald-400', border: 'border-emerald-400/20', dot: 'bg-emerald-400' },
  in_progress: { bg: 'bg-amber-400/10', text: 'text-amber-400', border: 'border-amber-400/20', dot: 'bg-amber-400' },
  paused: { bg: 'bg-orange-400/10', text: 'text-orange-400', border: 'border-orange-400/20', dot: 'bg-orange-400' },
  expired: { bg: 'bg-rose-400/10', text: 'text-rose-400', border: 'border-rose-400/20', dot: 'bg-rose-400' },
  voided: { bg: 'bg-rose-400/10', text: 'text-rose-400', border: 'border-rose-400/20', dot: 'bg-rose-400' },
  not_started: { bg: 'bg-slate-400/10', text: 'text-[var(--text-faint)]', border: 'border-slate-400/20', dot: 'bg-slate-400' },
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
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${s.bg} ${s.text} ${s.border}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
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
        <div className="absolute -top-20 -start-20 w-64 h-64 rounded-full blur-[100px] pointer-events-none" style={{ backgroundColor: `${GOLD}12` }} />
        <div className="relative">
          <p className="text-xs uppercase tracking-[0.3em] mb-2" style={{ color: GOLD }}>{t('assessmentManagement.administration')}</p>
          <h1 className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">{t('assessmentManagement.title')}</h1>
          <p className="text-sm text-[var(--text-faint)] mt-2">{t('assessmentManagement.subtitle')}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { key: 'total', label: t('assessmentManagement.stats.total'), value: stats.total, color: GOLD },
          { key: 'completed', label: t('assessmentManagement.stats.completed'), value: stats.completed, color: '#34d399' },
          { key: 'inProgress', label: t('assessmentManagement.stats.inProgress'), value: stats.in_progress, color: '#fbbf24' },
          { key: 'pending', label: t('assessmentManagement.stats.pending'), value: stats.pending, color: '#94a3b8' },
        ].map(stat => (
          <div key={stat.key} className="rounded-lg p-4 border border-[var(--divider)]" style={{ backgroundColor: CARD_BG }}>
            <p className="text-[10px] uppercase tracking-widest text-[var(--text-muted)]">{stat.label}</p>
            <p className="text-2xl font-bold font-mono mt-1" style={{ color: stat.color }}>{stat.value}</p>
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
            <div key={session.id} className="rounded-lg border border-[var(--divider)] overflow-hidden" style={{ backgroundColor: CARD_BG }}>
              {/* Session Row */}
              <button
                onClick={() => toggleExpand(session.id)}
                className="w-full flex items-center gap-4 p-4 text-left hover:bg-transparent transition-colors"
              >
                {/* Expand arrow */}
                <svg className={`w-4 h-4 text-[var(--text-muted)] transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                  fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>

                {/* User info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold" style={{ backgroundColor: GOLD + '20', color: GOLD }}>
                      {(user?.full_name || '?')[0].toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">{user?.full_name || t('assessmentManagement.session.unknownUser')}</p>
                      <p className="text-xs text-[var(--text-muted)] truncate">{user?.email || session.user_id.slice(0, 8)}</p>
                    </div>
                  </div>
                </div>

                {/* Use case */}
                <span className="hidden md:inline-flex px-2 py-0.5 rounded text-[10px] font-medium border border-[var(--divider)] text-[var(--text-faint)]">
                  {session.use_case === 'developmental'
                    ? t('assessmentManagement.useCase.developmental')
                    : t('assessmentManagement.useCase.hiringSupport')}
                </span>

                {/* Progress */}
                <div className="hidden sm:flex items-center gap-2 w-24">
                  <div className="flex-1 h-1.5 rounded-full bg-transparent overflow-hidden">
                    <div className="h-full rounded-full" style={{
                      width: `${(session.completion_ratio || 0) * 100}%`,
                      backgroundColor: session.status === 'completed' ? '#34d399' : GOLD
                    }} />
                  </div>
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">{Math.round((session.completion_ratio || 0) * 100)}%</span>
                </div>

                {/* Status */}
                <StatusPill status={session.status} t={t} />

                {/* Time */}
                <span className="hidden lg:inline text-xs text-[var(--text-muted)] w-16 text-right">
                  {timeAgo(session.last_activity || session.completed_at || session.started_at, (k, opts) => t(`common:${k}`, opts))}
                </span>
              </button>

              {/* Expanded Detail */}
              {isExpanded && (
                <div className="border-t border-[var(--divider)] bg-[var(--surface-sunken)] px-6 py-5 space-y-4" style={{ boxShadow: 'var(--nr-pressed)' }}>
                  {/* Session details */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                    <div>
                      <p className="text-[var(--text-muted)] uppercase tracking-wider mb-1">{t('assessmentManagement.session.sessionId')}</p>
                      <p className="font-mono text-[var(--text-faint)]">{session.id.slice(0, 12)}...</p>
                    </div>
                    <div>
                      <p className="text-[var(--text-muted)] uppercase tracking-wider mb-1">{t('assessmentManagement.session.items')}</p>
                      <p className="text-[var(--text-primary)]">{session.answered_items} / {session.total_items}</p>
                    </div>
                    <div>
                      <p className="text-[var(--text-muted)] uppercase tracking-wider mb-1">{t('assessmentManagement.session.condition')}</p>
                      <p className="text-[var(--text-primary)]">{t('assessmentManagement.session.moduleOrder', { condition: session.counterbalance_condition })}</p>
                    </div>
                    <div>
                      <p className="text-[var(--text-muted)] uppercase tracking-wider mb-1">{t('assessmentManagement.session.completed')}</p>
                      <p className="text-[var(--text-primary)]">{session.completed_at ? new Date(session.completed_at).toLocaleString() : '—'}</p>
                    </div>
                  </div>

                  {/* Reports section */}
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] font-semibold mb-3" style={{ color: GOLD }}>{t('assessmentManagement.reports.heading')}</p>

                    {isLoadingReports && (
                      <p className="text-xs text-[var(--text-muted)] animate-pulse">{t('assessmentManagement.reports.loading')}</p>
                    )}

                    {!isLoadingReports && sessionReports.length === 0 && REPORTABLE_STATUSES.has(session.status) && (
                      <div className="flex items-center gap-3">
                        <p className="text-xs text-[var(--text-muted)]">{t('assessmentManagement.reports.noReportsCompleted')}</p>
                        <Button size="sm" onClick={() => handleGenerateReport(session.id)}
                          disabled={generatingReport === session.id}
                          className="text-xs" style={{ backgroundColor: GOLD, color: 'var(--surface-base)' }}>
                          {generatingReport === session.id ? t('assessmentManagement.reports.generating') : t('assessmentManagement.reports.generate')}
                        </Button>
                      </div>
                    )}

                    {!isLoadingReports && sessionReports.length === 0 && !REPORTABLE_STATUSES.has(session.status) && (
                      <p className="text-xs text-[var(--text-muted)]">{t('assessmentManagement.reports.noReportsPending')}</p>
                    )}

                    {sessionReports.length > 0 && (
                      <div className="space-y-2">
                        {sessionReports.map(report => (
                          <div key={report.id} className="flex items-center justify-between p-3 rounded-lg border border-[var(--divider)] bg-[var(--surface-base)]">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: GOLD + '15' }}>
                                <svg className="w-4 h-4" style={{ color: GOLD }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                                </svg>
                              </div>
                              <div>
                                <p className="text-sm font-medium text-[var(--text-primary)] capitalize">{t('assessmentManagement.reports.audienceReport', { audience: report.audience_type })}</p>
                                <p className="text-[10px] text-[var(--text-muted)]">
                                  {report.validity_state} · {report.generated_at ? new Date(report.generated_at).toLocaleString() : ''}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button size="sm" variant="outline"
                                className="text-xs border-[var(--divider)] text-[var(--text-faint)] hover:text-[var(--text-primary)]"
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
                          className="text-xs" style={{ backgroundColor: GOLD, color: 'var(--surface-base)' }}>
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
            <p className="text-sm text-[var(--text-muted)]">{t('assessmentManagement.noResults')}</p>
          </div>
        )}
      </div>
    </div>
  );
}
