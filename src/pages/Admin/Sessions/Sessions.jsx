import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { downloadReportPdf as downloadPdf } from '@/api/reports';
import { normalizeLanguage } from '@/api/userPreferences';
import { triggerScoringAllowingConflict } from '@/lib/scoringActions';
import { getSessionForm } from '@/api/sessionForms';
import { voidSession, resetSession, reopenSession } from '@/api/sessions';
import { listUsers, isCandidateUser, matchesUserQuery } from '@/api/users';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import EmptyState from '@/components/common/EmptyState';
import StatusBadge from '@/components/common/StatusBadge';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import { useAuth } from '@/hooks/useAuth';
import { canAccess } from '@/routes/routeAccess';
import { SESSIONS_FILTER_SCHEMA, SESSIONS_DEFAULTS, filterSessions } from './sessionFilters';

function truncateId(id) {
  return id ? id.slice(0, 8) + '...' : '—';
}

function formatDate(iso, lang) {
  if (!iso) return '—';
  // i18n.language can be a BCP-47 tag like "en-US" or just "ar"; pass it
  // straight through to toLocaleString so Arabic renders Hijri-friendly
  // numerals and right-to-left date components.
  const localeTag = lang && lang.startsWith('ar') ? 'ar' : 'en-US';
  return new Date(iso).toLocaleString(localeTag, {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Backend session.status values are snake_case (e.g. "in_progress",
// "not_started") while the glossary keys are camelCase. Normalize so the
// `glossary:sessionStatus.*` lookup can stay canonical.
function snakeToCamel(s) {
  if (!s || typeof s !== 'string') return s;
  return s.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

const REPORTABLE_STATUSES = new Set(['completed', 'expired', 'voided']);

export default function Sessions() {
  const { t, i18n } = useTranslation(['admin', 'glossary']);
  const navigate = useNavigate();
  const { user } = useAuth();
  // Only show QC to roles the /admin/qc guard lets through (admin + assessor
  // per routeAccess), never a link that 403s.
  const canOpenQc = canAccess(user?.role, '/admin/qc');
  const [searchParams] = useSearchParams();
  const sessionFormId = searchParams.get('session_form_id');
  const formId = searchParams.get('form_id');
  const blueprintId = searchParams.get('blueprint_id');
  const assignDirectMode = !sessionFormId && !!formId;
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scoreSuccess, setScoreSuccess] = useState('');
  const [reportBusyKey, setReportBusyKey] = useState('');

  // Customized-form assign banner state (E-10)
  const [sessionFormMeta, setSessionFormMeta] = useState(null);
  const [assignUseCase, setAssignUseCase] = useState('developmental');
  const [assigning, setAssigning] = useState(false);
  // Store the COUNT, not the translated sentence. Freezing t()'s output in
  // state pins the message to whatever language was active when it was set, so
  // switching language afterwards left a stale string on screen.
  const [assignOkCount, setAssignOkCount] = useState(null);
  const [assignError, setAssignError] = useState('');
  // null = still loading (don't flash "No candidate users found" before data arrives)
  const [userList, setUserList] = useState(null);
  const [userListError, setUserListError] = useState('');
  // Selection is by user id; the assign call still takes the email
  const [selectedIds, setSelectedIds] = useState([]);
  const [assignResults, setAssignResults] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [forceAllDomains, setForceAllDomains] = useState(true);

  const [confirm, setConfirm] = useState(null); // { action, sessionId }
  const [actionBusy, setActionBusy] = useState('');

  async function runConfirmedAction() {
    if (!confirm) return;
    setActionBusy(confirm.sessionId);
    setError('');
    try {
      if (confirm.action === 'void') await voidSession(confirm.sessionId);
      else if (confirm.action === 'reset') await resetSession(confirm.sessionId);
      else if (confirm.action === 'reopen') await reopenSession(confirm.sessionId);
      setConfirm(null);
      await loadSessions();
    } catch (err) {
      setError(translateError(err));
    } finally {
      setActionBusy('');
    }
  }

  const filters = useFilters({ defaults: SESSIONS_DEFAULTS });
  const visibleSessions = useMemo(
    () => filterSessions(sessions, filters.values),
    [sessions, filters.values]
  );

  useEffect(() => {
    loadSessions();
  }, []);

  useEffect(() => {
    if (!sessionFormId) {
      setSessionFormMeta(null);
      return;
    }
    let cancelled = false;
    getSessionForm(sessionFormId)
      .then((sf) => { if (!cancelled) setSessionFormMeta(sf); })
      .catch(() => { if (!cancelled) setSessionFormMeta({ id: sessionFormId }); });
    return () => { cancelled = true; };
  }, [sessionFormId]);

  async function handleAssignSessionForm(e) {
    e?.preventDefault?.();
    setAssignError('');
    setAssignOkCount(null);
    setAssignResults([]);
    const byId = new Map((userList || []).map((u) => [u.id, u]));
    const targets = Array.from(new Set(
      selectedIds.map((id) => byId.get(id)?.email).filter(Boolean),
    ));
    if (targets.length === 0) {
      setAssignError(t('sessions.selectAtLeastOne'));
      return;
    }
    setAssigning(true);
    const results = [];
    for (const email of targets) {
      try {
        const body = { candidate_email: email, use_case: assignUseCase, force_all_domains: forceAllDomains };
        if (sessionFormId) body.session_form_id = sessionFormId;
        else if (formId) body.form_id = formId;
        if (blueprintId) body.role_blueprint_id = blueprintId;
        const res = await api.post('/sessions/assign', body);
        results.push({ email, ok: true, session_id: res.data?.id || '' });
      } catch (err) {
        results.push({ email, ok: false, error: translateError(err) });
      }
    }
    setAssignResults(results);
    const okCount = results.filter(r => r.ok).length;
    if (okCount > 0) setAssignOkCount(okCount);
    setSelectedIds([]);
    setAssigning(false);
    loadSessions();
  }

  useEffect(() => {
    if (!(sessionFormId || formId)) return;
    let cancelled = false;
    setUserList(null);
    setUserListError('');
    listUsers()
      .then((users) => { if (!cancelled) setUserList(users.filter(isCandidateUser)); })
      .catch((err) => {
        if (cancelled) return;
        // A failed load is an error, not "no candidates"
        setUserList([]);
        setUserListError(translateError(err));
      });
    return () => { cancelled = true; };
  }, [sessionFormId, formId]);

  function toggleSelectedUser(id) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const matchingUsers = useMemo(
    () => (userList || []).filter((u) => matchesUserQuery(u, userSearch)),
    [userList, userSearch],
  );

  async function loadSessions() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/sessions/admin/all?include_voided=true');
      setSessions(res.data);
    } catch (err) {
      setError(translateError(err));
    } finally {
      setLoading(false);
    }
  }

  async function triggerScoring(sessionId) {
    // Both banners, every time: Score reports success in `scoreSuccess` and
    // failure in the shared `error`, so leaving a previous action's error up
    // renders a report-generation failure directly above a successful scoring
    // result (NEXUS-30).
    setScoreSuccess('');
    setError('');
    try {
      // 409: the session is already scored (completion scores it), which is
      // not an error for this button.
      const { alreadyScored, run } = await triggerScoringAllowingConflict(sessionId);
      if (alreadyScored) {
        setScoreSuccess(t('sessions.scoring.alreadyScored', { sessionId: sessionId.slice(0, 8) }));
        return;
      }
      setScoreSuccess(t('sessions.scoring.triggered', {
        sessionId: sessionId.slice(0, 8),
        runId: (run?.id || run?.run_id || 'N/A').toString().slice(0, 8),
      }));
    } catch (err) {
      setError(translateError(err));
    }
  }

  async function fetchReportsForSession(sessionId) {
    const reportLanguage = normalizeLanguage(localStorage.getItem('lang') || i18n.language);
    const res = await api.get(`/reports/session/${sessionId}?language=${reportLanguage}`);
    return Array.isArray(res.data) ? res.data : [];
  }

  async function ensureAdminReport(sessionId) {
    const reportLanguage = normalizeLanguage(localStorage.getItem('lang') || i18n.language);
    let sessionReports = await fetchReportsForSession(sessionId);
    let adminReport = sessionReports.find((report) => report.audience_type === 'admin');

    if (!adminReport) {
      await api.post(`/reports/generate/${sessionId}?audiences=candidate&audiences=admin&language=${reportLanguage}`);
      sessionReports = await fetchReportsForSession(sessionId);
      adminReport = sessionReports.find((report) => report.audience_type === 'admin');
    }

    if (!adminReport) {
      throw new Error(t('sessions.errors.adminReportNotAvailable'));
    }

    return adminReport;
  }

  function downloadReportPdf(reportId) {
    return downloadPdf(reportId, { filename: `nexus-report-${reportId.slice(0, 8)}.pdf` });
  }

  async function handleOpenAdminReport(sessionId) {
    const busyKey = `${sessionId}:view-admin`;
    setReportBusyKey(busyKey);
    setError('');
    setScoreSuccess('');
    try {
      await ensureAdminReport(sessionId);
      navigate(`/reports/${sessionId}/admin`);
    } catch (err) {
      setError(translateError(err));
    } finally {
      setReportBusyKey('');
    }
  }

  async function handleDownloadAdminReport(sessionId) {
    const busyKey = `${sessionId}:download-admin`;
    setReportBusyKey(busyKey);
    setError('');
    setScoreSuccess('');
    try {
      const adminReport = await ensureAdminReport(sessionId);
      await downloadReportPdf(adminReport.id);
    } catch (err) {
      setError(translateError(err));
    } finally {
      setReportBusyKey('');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title={t('sessions.title')} subtitle={t('sessions.subtitle', { count: sessions.length })} glowColor="violet" />
        <Button
          variant="outline"
          size="sm"
          onClick={loadSessions}
          disabled={loading}
          className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
        >
          {loading ? t('sessions.loading') : t('sessions.actions.refresh')}
        </Button>
      </div>

      {sessions.length > 0 && (
        <FilterBar
          schema={SESSIONS_FILTER_SCHEMA}
          filters={filters}
          t={t}
          shown={visibleSessions.length}
          total={sessions.length}
        />
      )}

      {(sessionFormId || assignDirectMode) && (
        <div className="p-5 rounded-lg bg-[var(--surface-raised)] border-2 border-cyan-400/60 shadow-[0_0_24px_rgba(34,211,238,0.15)] space-y-3">
          <div className="text-base font-semibold text-cyan-300">{t('sessions.assignPanel.heading')}</div>
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-cyan-300/80">
                {assignDirectMode ? t('sessions.assignPanel.directLabel') : t('sessions.assignPanel.customizedLabel')}
              </div>
              <div className="text-sm text-[var(--text-primary)] font-medium mt-1">
                {assignDirectMode
                  ? t('sessions.assignPanel.defaultFormName')
                  : (sessionFormMeta?.name || t('sessions.assignPanel.customizedFormName'))}
                <span className="ml-2 font-mono text-xs text-[var(--text-faint)]">
                  {(sessionFormId || formId).slice(0, 8)}...
                </span>
              </div>
              {assignDirectMode && blueprintId && (
                <div className="text-xs text-[var(--text-muted)] mt-1">
                  {t('sessions.assignPanel.assessmentRef', { id: blueprintId.slice(0, 8) })}
                </div>
              )}
              {sessionFormMeta?.items && (
                <div className="text-xs text-[var(--text-muted)] mt-1">
                  {t('sessions.assignPanel.itemsCount', { count: sessionFormMeta.items.length })}
                  {sessionFormMeta.blueprint_id ? ` · ${t('sessions.assignPanel.assessmentRef', { id: String(sessionFormMeta.blueprint_id).slice(0, 8) })}` : ''}
                  {sessionFormMeta.locked_at ? t('sessions.assignPanel.lockedSuffix') : ''}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate('/admin/sessions', { replace: true })}
              className="text-xs text-[var(--text-faint)] hover:text-[var(--text-primary)] underline-offset-2 hover:underline"
            >
              {t('sessions.assignPanel.cancel')}
            </button>
          </div>
          <form onSubmit={handleAssignSessionForm} className="space-y-3">
            <div>
              <label className="block text-xs text-[var(--text-faint)] mb-1">
                {t('sessions.assignPanel.selectUsersLabel', { count: selectedIds.length })}
              </label>
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={t('sessions.searchPlaceholder')}
                className="w-full px-3 py-2 mb-2 rounded bg-[var(--surface-raised)] border border-[var(--divider-strong)] text-sm text-[var(--text-secondary)] outline-none focus:border-cyan-400/50"
              />
              {userList === null ? (
                <div role="status" className="text-xs text-[var(--text-faint)] px-3 py-2 rounded border border-[var(--divider)]">
                  {t('sessions.assignPanel.loadingCandidates')}
                </div>
              ) : userListError ? (
                <div role="alert" className="text-xs text-rose-300 px-3 py-2 rounded border border-rose-400/30">
                  {t('sessions.assignPanel.loadCandidatesFailed', { error: userListError })}
                </div>
              ) : userList.length === 0 ? (
                <div className="text-xs text-[var(--text-faint)] px-3 py-2 rounded border border-[var(--divider)]">
                  {t('sessions.assignPanel.noCandidates')}
                </div>
              ) : matchingUsers.length === 0 ? (
                <div role="status" className="text-xs text-[var(--text-faint)] px-3 py-2 rounded border border-[var(--divider)]">
                  {t('sessions.assignPanel.noMatches', { query: userSearch.trim() })}
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto rounded border border-[var(--divider)] divide-y divide-[var(--divider)]">
                  {matchingUsers.map((u) => {
                    const checked = selectedIds.includes(u.id);
                    return (
                      <label
                        key={u.id}
                        className={`flex items-center gap-3 px-3 py-2 cursor-pointer text-sm ${checked ? 'bg-cyan-400/10' : 'hover:bg-[var(--surface-raised)]'}`}
                      >
                        <input type="checkbox" checked={checked} onChange={() => toggleSelectedUser(u.id)} />
                        <div className="flex-1 min-w-0">
                          <div className="text-[var(--text-primary)] break-words">{u.full_name || u.email}</div>
                          <bdi dir="ltr" className="block text-xs text-[var(--text-faint)] break-all">{u.email}</bdi>
                        </div>
                        {u.is_active === false && (
                          <span className="shrink-0 text-[10px] uppercase tracking-wider text-amber-300/80">
                            {t('sessions.assignPanel.inactive')}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs text-[var(--text-faint)] mb-1">{t('sessions.assignPanel.useCaseLabel')}</label>
                <select
                  value={assignUseCase}
                  onChange={(e) => setAssignUseCase(e.target.value)}
                  className="px-3 py-2 rounded bg-[var(--surface-raised)] border border-[var(--divider-strong)] text-sm text-[var(--text-secondary)] outline-none"
                >
                  <option value="developmental">{t('sessions.assignPanel.useCase.developmental')}</option>
                  <option value="hiring_support_validated_blueprint">{t('sessions.assignPanel.useCase.hiringSupport')}</option>
                  <option value="coaching">{t('sessions.assignPanel.useCase.coaching')}</option>
                  <option value="succession_planning">{t('sessions.assignPanel.useCase.successionPlanning')}</option>
                  <option value="team_development">{t('sessions.assignPanel.useCase.teamDevelopment')}</option>
                  <option value="self_reflection">{t('sessions.assignPanel.useCase.selfReflection')}</option>
                  <option value="onboarding">{t('sessions.assignPanel.useCase.onboarding')}</option>
                  <option value="promotion_readiness">{t('sessions.assignPanel.useCase.promotionReadiness')}</option>
                </select>
              </div>
              <Button
                type="submit"
                disabled={assigning || selectedIds.length === 0}
                className="bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/30"
              >
                {assigning
                  ? t('sessions.assignPanel.submitting')
                  : t('sessions.assignPanel.submit', { count: selectedIds.length })}
              </Button>
            </div>

            <label className="flex items-start gap-3 p-3 rounded border border-[var(--divider)] cursor-pointer hover:bg-[var(--surface-base)]">
              <input
                type="checkbox"
                checked={forceAllDomains}
                onChange={(e) => setForceAllDomains(e.target.checked)}
                className="mt-0.5"
              />
              <div>
                <div className="text-sm text-[var(--text-primary)] font-medium">{t('sessions.assignPanel.forceAllDomainsLabel')}</div>
                <div className="text-xs text-[var(--text-faint)] mt-0.5">
                  {t('sessions.assignPanel.forceAllDomainsHelp')}
                </div>
              </div>
            </label>
          </form>
          {assignOkCount != null && (
            <div className="text-xs text-emerald-400">
              {t('sessions.assignPanel.successCount', { count: assignOkCount })}
            </div>
          )}
          {assignError && (
            <div className="text-xs text-rose-400">{assignError}</div>
          )}
          {assignResults.length > 0 && (
            <div className="space-y-1 pt-1">
              {assignResults.map((r, i) => (
                <div key={i} className={`text-xs px-2 py-1 rounded ${r.ok ? 'text-emerald-400 bg-emerald-400/5' : 'text-rose-400 bg-rose-400/5'}`}>
                  {r.ok
                    ? t('sessions.assignPanel.resultOk', { email: r.email, sessionId: r.session_id.slice(0, 8) })
                    : t('sessions.assignPanel.resultFail', { email: r.email, error: r.error })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {scoreSuccess && (
        <div className="p-3 rounded-lg bg-emerald-400/10 border border-emerald-400/20 text-sm text-emerald-400 animate-fade-in">
          {scoreSuccess}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-400/10 border border-rose-400/20 text-sm text-rose-400">
          {error}
        </div>
      )}

      <div className="rounded-xl bg-transparent border border-[var(--divider)] overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-[var(--divider)] hover:bg-transparent">
              <TableHead className="text-[var(--text-faint)]">{t('sessions.table.candidate', { defaultValue: 'Candidate' })}</TableHead>
              <TableHead className="text-[var(--text-faint)]">{t('sessions.table.useCase')}</TableHead>
              <TableHead className="text-[var(--text-faint)]">{t('sessions.table.status')}</TableHead>
              <TableHead className="text-[var(--text-faint)]">{t('sessions.table.completion')}</TableHead>
              <TableHead className="text-[var(--text-faint)]">{t('sessions.table.cbCondition')}</TableHead>
              <TableHead className="text-[var(--text-faint)]">{t('sessions.table.created')}</TableHead>
              <TableHead className="text-[var(--text-faint)] text-right">{t('sessions.table.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && sessions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <LoadingSpinner text={t('sessions.loading')} />
                </TableCell>
              </TableRow>
            ) : sessions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState icon="◎" title={t('sessions.emptyTitle')} description={t('sessions.emptyDescription')} />
                </TableCell>
              </TableRow>
            ) : visibleSessions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState icon="◎" title={t('sessions.noMatchTitle', { defaultValue: 'No sessions match' })} description={t('sessions.noMatchDescription', { defaultValue: 'Try widening or clearing your filters.' })} />
                </TableCell>
              </TableRow>
            ) : (
              visibleSessions.map((s) => (
                <TableRow key={s.id} className="border-[var(--divider)] hover:bg-transparent">
                  <TableCell>
                    <div className="text-sm text-[var(--text-primary)] truncate max-w-[220px]">
                      {s.candidate_name || s.candidate_email || truncateId(s.id)}
                    </div>
                    {s.candidate_email && (
                      <div className="text-xs text-[var(--text-faint)] font-mono truncate max-w-[220px]">{s.candidate_email}</div>
                    )}
                    {s.form_name && (
                      <div className="text-[10px] text-[var(--text-faint)] mt-0.5 truncate max-w-[220px]">{s.form_name}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-[var(--text-secondary)]">
                    {t(`glossary:useCase.${snakeToCamel(s.use_case)}`, { defaultValue: s.use_case })}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={s.status}
                      label={t(`glossary:sessionStatus.${snakeToCamel(s.status)}`, { defaultValue: s.status })}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 bg-transparent rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 rounded-full transition-all"
                          style={{ width: `${(s.completion_ratio || 0) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs text-[var(--text-faint)]">
                        {Math.round((s.completion_ratio || 0) * 100)}%
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)] font-mono">
                    {s.counterbalance_condition || '—'}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-faint)]">
                    {formatDate(s.started_at, i18n.language)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      {REPORTABLE_STATUSES.has(s.status) && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenAdminReport(s.id)}
                            disabled={reportBusyKey === `${s.id}:view-admin` || reportBusyKey === `${s.id}:download-admin`}
                            className="text-xs text-cyan-400/70 hover:text-cyan-300 hover:bg-cyan-500/10 h-7 px-2"
                          >
                            {reportBusyKey === `${s.id}:view-admin` ? t('sessions.actions.opening') : t('sessions.actions.adminReport')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDownloadAdminReport(s.id)}
                            disabled={reportBusyKey === `${s.id}:view-admin` || reportBusyKey === `${s.id}:download-admin`}
                            className="text-xs text-emerald-400/70 hover:text-emerald-300 hover:bg-emerald-500/10 h-7 px-2"
                          >
                            {reportBusyKey === `${s.id}:download-admin` ? t('sessions.actions.preparing') : t('sessions.actions.adminPdf')}
                          </Button>
                        </>
                      )}
                      {/* QC review needs a finished scoring run: Completed sessions only
                          (not expired/voided). The id rides in the URL and QC Review
                          auto-loads that session's governance results. */}
                      {canOpenQc && s.status === 'completed' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/admin/qc?session=${encodeURIComponent(s.id)}`)}
                          className="text-xs text-[var(--text-faint)] hover:text-[var(--text-primary)] hover:bg-transparent h-7 px-2"
                        >
                          {t('sessions.actions.qc')}
                        </Button>
                      )}
                      {REPORTABLE_STATUSES.has(s.status) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => triggerScoring(s.id)}
                          className="text-xs text-amber-400/70 hover:text-amber-300 hover:bg-amber-500/10 h-7 px-2"
                        >
                          {t('sessions.actions.score')}
                        </Button>
                      )}
                      {['completed', 'voided', 'expired'].includes(s.status) && (
                        <Button variant="ghost" size="sm"
                          onClick={() => setConfirm({ action: 'reopen', sessionId: s.id })}
                          className="text-xs text-sky-400/70 hover:text-sky-300 h-7 px-2">
                          {t('sessions.actions.reopen', { defaultValue: 'Reopen' })}
                        </Button>
                      )}
                      {['not_started', 'in_progress', 'paused'].includes(s.status) && (
                        <Button variant="ghost" size="sm"
                          onClick={() => setConfirm({ action: 'reset', sessionId: s.id })}
                          className="text-xs text-amber-400/70 hover:text-amber-300 h-7 px-2">
                          {t('sessions.actions.reset', { defaultValue: 'Reset' })}
                        </Button>
                      )}
                      <Button variant="ghost" size="sm"
                        disabled={actionBusy === s.id}
                        onClick={() => setConfirm({ action: 'void', sessionId: s.id })}
                        className="text-xs text-rose-400/70 hover:text-rose-300 h-7 px-2">
                        {t('sessions.actions.delete', { defaultValue: 'Delete' })}
                      </Button>
                      <Link
                        to={`/admin/sessions/${s.id}`}
                        className="text-xs text-[var(--text-faint)] hover:text-[var(--text-primary)] transition-colors h-7 px-2 flex items-center"
                      >
                        {t('sessions.actions.view')}
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
             onClick={() => setConfirm(null)}>
          <div className="bg-[var(--surface-raised)] border border-[var(--divider-strong)] rounded-xl p-6 max-w-sm space-y-4"
               onClick={(e) => e.stopPropagation()}>
            <p className="text-sm text-[var(--text-primary)]">
              {t(`sessions.confirm.${confirm.action}`, {
                defaultValue: {
                  void: 'Permanently delete this session? This cannot be undone.',
                  reset: 'Reset this session? All the candidate\'s responses will be erased.',
                  reopen: 'Reopen this session back to in-progress?',
                }[confirm.action],
              })}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirm(null)}>
                {t('sessions.confirm.cancel', { defaultValue: 'Cancel' })}
              </Button>
              <Button size="sm" onClick={runConfirmedAction}
                className="bg-rose-500/20 text-rose-200 border border-rose-400/30">
                {t('sessions.confirm.confirm', { defaultValue: 'Confirm' })}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
