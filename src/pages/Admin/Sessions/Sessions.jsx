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
import * as sy from '../common/syStyles';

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
          className={sy.BTN_GHOST_SM}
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
        <div className={`${sy.PANE} p-[22px] space-y-4`}>
          <div className={sy.SECTION_TITLE}>{t('sessions.assignPanel.heading')}</div>
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <div className="section-label rtl:!text-[13px]">
                {assignDirectMode ? t('sessions.assignPanel.directLabel') : t('sessions.assignPanel.customizedLabel')}
              </div>
              <div className="text-sm text-[var(--sy-text)] font-semibold mt-1">
                {assignDirectMode
                  ? t('sessions.assignPanel.defaultFormName')
                  : (sessionFormMeta?.name || t('sessions.assignPanel.customizedFormName'))}
                <span className="ms-2 font-mono text-xs rtl:text-[13px] text-[var(--sy-muted)]">
                  {(sessionFormId || formId).slice(0, 8)}...
                </span>
              </div>
              {assignDirectMode && blueprintId && (
                <div className="text-xs rtl:text-[13px] text-[var(--sy-muted)] mt-1">
                  {t('sessions.assignPanel.assessmentRef', { id: blueprintId.slice(0, 8) })}
                </div>
              )}
              {sessionFormMeta?.items && (
                <div className="text-xs rtl:text-[13px] text-[var(--sy-muted)] mt-1">
                  {t('sessions.assignPanel.itemsCount', { count: sessionFormMeta.items.length })}
                  {sessionFormMeta.blueprint_id ? ` · ${t('sessions.assignPanel.assessmentRef', { id: String(sessionFormMeta.blueprint_id).slice(0, 8) })}` : ''}
                  {sessionFormMeta.locked_at ? t('sessions.assignPanel.lockedSuffix') : ''}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate('/admin/sessions', { replace: true })}
              className={sy.BTN_GHOST_SM}
            >
              {t('sessions.assignPanel.cancel')}
            </button>
          </div>
          <form onSubmit={handleAssignSessionForm} className="space-y-3">
            <div>
              <label className={`${sy.LABEL} mb-1.5`}>
                {t('sessions.assignPanel.selectUsersLabel', { count: selectedIds.length })}
              </label>
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={t('sessions.searchPlaceholder')}
                className={`${sy.INPUT_PILL} mb-2`}
              />
              {userList === null ? (
                <div role="status" className="text-xs rtl:text-[13px] text-[var(--sy-muted)] px-4 py-3 rounded-[14px] bg-[var(--sy-well)]">
                  {t('sessions.assignPanel.loadingCandidates')}
                </div>
              ) : userListError ? (
                <div role="alert" className={`${sy.BANNER_ERR} text-xs rtl:text-[13px]`}>
                  {t('sessions.assignPanel.loadCandidatesFailed', { error: userListError })}
                </div>
              ) : userList.length === 0 ? (
                <div className="text-xs rtl:text-[13px] text-[var(--sy-muted)] px-4 py-3 rounded-[14px] bg-[var(--sy-well)]">
                  {t('sessions.assignPanel.noCandidates')}
                </div>
              ) : matchingUsers.length === 0 ? (
                <div role="status" className="text-xs rtl:text-[13px] text-[var(--sy-muted)] px-4 py-3 rounded-[14px] bg-[var(--sy-well)]">
                  {t('sessions.assignPanel.noMatches', { query: userSearch.trim() })}
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto rounded-[14px] border border-[color:var(--sy-line-2)] bg-[var(--sy-glass-2)] divide-y divide-[color:var(--sy-line)]">
                  {matchingUsers.map((u) => {
                    const checked = selectedIds.includes(u.id);
                    return (
                      <label
                        key={u.id}
                        className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer text-sm ${checked ? 'bg-[var(--sy-well)]' : 'hover:bg-[var(--sy-well)]'}`}
                      >
                        <input type="checkbox" checked={checked} onChange={() => toggleSelectedUser(u.id)} className={sy.CHECKBOX} />
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-[var(--sy-text)] break-words">{u.full_name || u.email}</div>
                          <bdi dir="ltr" className="block text-xs rtl:text-[13px] text-[var(--sy-muted)] break-all">{u.email}</bdi>
                        </div>
                        {u.is_active === false && (
                          <span className={`shrink-0 ${sy.STATUS}`}><span aria-hidden className={sy.DOT} style={sy.dot('faint')} />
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
                <label className={`${sy.LABEL} mb-1.5`}>{t('sessions.assignPanel.useCaseLabel')}</label>
                <select
                  value={assignUseCase}
                  onChange={(e) => setAssignUseCase(e.target.value)}
                  className={sy.INPUT}
                >
                  <option value="developmental">{t('sessions.assignPanel.useCase.developmental')}</option>
                  <option value="hiring_support_validated_blueprint">{t('sessions.assignPanel.useCase.hiringSupport')}</option>
                </select>
              </div>
              <Button
                type="submit"
                disabled={assigning || selectedIds.length === 0}
                className={sy.BTN_INK}
              >
                {assigning
                  ? t('sessions.assignPanel.submitting')
                  : t('sessions.assignPanel.submit', { count: selectedIds.length })}
              </Button>
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-[16px] bg-[var(--sy-well)] cursor-pointer">
              <input
                type="checkbox"
                checked={forceAllDomains}
                onChange={(e) => setForceAllDomains(e.target.checked)}
                className={`mt-0.5 ${sy.CHECKBOX}`}
              />
              <div>
                <div className="text-sm text-[var(--sy-text)] font-semibold">{t('sessions.assignPanel.forceAllDomainsLabel')}</div>
                <div className={`${sy.HINT} mt-0.5`}>
                  {t('sessions.assignPanel.forceAllDomainsHelp')}
                </div>
              </div>
            </label>
          </form>
          {assignOkCount != null && (
            <div className={`text-xs rtl:text-[13px] ${sy.TEXT_OK}`}>
              {t('sessions.assignPanel.successCount', { count: assignOkCount })}
            </div>
          )}
          {assignError && (
            <div className={`text-xs rtl:text-[13px] ${sy.TEXT_ERR}`}>{assignError}</div>
          )}
          {assignResults.length > 0 && (
            <div className="space-y-1 pt-1">
              {assignResults.map((r, i) => (
                <div key={i} className={`text-xs rtl:text-[13px] px-3 py-1.5 rounded-[12px] ${r.ok ? 'text-[var(--sy-good)] bg-[color-mix(in_srgb,var(--sy-good)_8%,transparent)]' : 'text-[var(--sy-bad)] bg-[color-mix(in_srgb,var(--sy-bad)_8%,transparent)]'}`}>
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
        <div className={`${sy.BANNER_OK} animate-fade-in`}>
          {scoreSuccess}
        </div>
      )}
      {error && (
        <div className={sy.BANNER_ERR}>
          {error}
        </div>
      )}

      <div className={sy.TABLE_WRAP}>
        <Table>
          <TableHeader>
            <TableRow className={sy.TR_HEAD}>
              <TableHead className={sy.TH}>{t('sessions.table.candidate', { defaultValue: 'Candidate' })}</TableHead>
              <TableHead className={sy.TH}>{t('sessions.table.useCase')}</TableHead>
              <TableHead className={sy.TH}>{t('sessions.table.status')}</TableHead>
              <TableHead className={sy.TH}>{t('sessions.table.completion')}</TableHead>
              <TableHead className={sy.TH}>{t('sessions.table.cbCondition')}</TableHead>
              <TableHead className={sy.TH}>{t('sessions.table.created')}</TableHead>
              <TableHead className={`${sy.TH} text-end`}>{t('sessions.table.actions')}</TableHead>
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
                <TableRow key={s.id} className={sy.TR}>
                  <TableCell>
                    <div className="text-sm font-semibold text-[var(--sy-text)] truncate max-w-[220px]">
                      {s.candidate_name || s.candidate_email || truncateId(s.id)}
                    </div>
                    {s.candidate_email && (
                      <div className="text-xs rtl:text-[13px] text-[var(--sy-muted)] truncate max-w-[220px]">{s.candidate_email}</div>
                    )}
                    {s.form_name && (
                      <div className="text-[11px] rtl:text-[12.5px] text-[var(--sy-muted)] mt-0.5 truncate max-w-[220px]">{s.form_name}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-[var(--sy-text)]">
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
                      <div className={`w-20 ${sy.METER_TRACK}`}>
                        <div
                          className={`${sy.METER_FILL} bg-[var(--sy-pine)]`}
                          style={{ width: `${(s.completion_ratio || 0) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs rtl:text-[13px] text-[var(--sy-muted)] tabular-nums">
                        {Math.round((s.completion_ratio || 0) * 100)}%
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs rtl:text-[13px] text-[var(--sy-muted)] font-mono">
                    {s.counterbalance_condition || '—'}
                  </TableCell>
                  <TableCell className="text-xs rtl:text-[13px] text-[var(--sy-muted)] tabular-nums whitespace-nowrap">
                    {formatDate(s.started_at, i18n.language)}
                  </TableCell>
                  <TableCell className="text-end">
                    <div className="flex items-center justify-end gap-1">
                      {REPORTABLE_STATUSES.has(s.status) && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenAdminReport(s.id)}
                            disabled={reportBusyKey === `${s.id}:view-admin` || reportBusyKey === `${s.id}:download-admin`}
                            className={sy.ROW_ACTION}
                          >
                            {reportBusyKey === `${s.id}:view-admin` ? t('sessions.actions.opening') : t('sessions.actions.adminReport')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDownloadAdminReport(s.id)}
                            disabled={reportBusyKey === `${s.id}:view-admin` || reportBusyKey === `${s.id}:download-admin`}
                            className={sy.ROW_ACTION}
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
                          className={sy.ROW_ACTION}
                        >
                          {t('sessions.actions.qc')}
                        </Button>
                      )}
                      {REPORTABLE_STATUSES.has(s.status) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => triggerScoring(s.id)}
                          className={sy.ROW_ACTION}
                        >
                          {t('sessions.actions.score')}
                        </Button>
                      )}
                      {['completed', 'voided', 'expired'].includes(s.status) && (
                        <Button variant="ghost" size="sm"
                          onClick={() => setConfirm({ action: 'reopen', sessionId: s.id })}
                          className={sy.ROW_ACTION}>
                          {t('sessions.actions.reopen', { defaultValue: 'Reopen' })}
                        </Button>
                      )}
                      {['not_started', 'in_progress', 'paused'].includes(s.status) && (
                        <Button variant="ghost" size="sm"
                          onClick={() => setConfirm({ action: 'reset', sessionId: s.id })}
                          className={sy.ROW_ACTION}>
                          {t('sessions.actions.reset', { defaultValue: 'Reset' })}
                        </Button>
                      )}
                      <Button variant="ghost" size="sm"
                        disabled={actionBusy === s.id}
                        onClick={() => setConfirm({ action: 'void', sessionId: s.id })}
                        className={sy.ROW_ACTION_DANGER}>
                        {t('sessions.actions.delete', { defaultValue: 'Delete' })}
                      </Button>
                      <Link
                        to={`/admin/sessions/${s.id}`}
                        className={sy.ROW_ACTION}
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
        <div className={`fixed inset-0 z-50 flex items-center justify-center px-4 ${sy.BACKDROP}`}
             onClick={() => setConfirm(null)}>
          <div className={`${sy.MODAL} max-w-sm space-y-4`}
               onClick={(e) => e.stopPropagation()}>
            <p className="text-[13.5px] text-[var(--sy-text)]">
              {t(`sessions.confirm.${confirm.action}`, {
                defaultValue: {
                  void: 'Permanently delete this session? This cannot be undone.',
                  reset: 'Reset this session? All the candidate\'s responses will be erased.',
                  reopen: 'Reopen this session back to in-progress?',
                }[confirm.action],
              })}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirm(null)} className={sy.BTN_GHOST_SM}>
                {t('sessions.confirm.cancel', { defaultValue: 'Cancel' })}
              </Button>
              <Button size="sm" onClick={runConfirmedAction}
                className={confirm.action === 'reopen' ? sy.BTN_INK_SM : sy.BTN_DANGER_SM}>
                {t('sessions.confirm.confirm', { defaultValue: 'Confirm' })}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
