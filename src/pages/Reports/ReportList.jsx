/**
 * ReportList.jsx
 * Role-aware report page:
 * - Candidates: see their own reports automatically
 * - Admins: generate + manage reports for any session
 */

import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api, { translateError } from '@/lib/http';
import { normalizeLanguage } from '@/api/userPreferences';
import { defaultAudienceForRole } from '@/lib/reportAudience';
import { mapWithConcurrency } from '@/lib/mapWithConcurrency';
import { candidateReportState } from '@/lib/reportRelease';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import { REPORT_DEFAULTS, buildReportSchema, filterReports, distinctValues, onePerSession, latestPerAudience } from './reportFilters';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Tabs, TabsList, TabsTrigger, TabsContent,
} from '@/components/ui/tabs';

import { ValidityBadge } from '@/components/common/GovernanceChips';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import EmptyState from '@/components/common/EmptyState';

// ── Audience options for admin generation ──
const AUDIENCE_OPTION_IDS = ['candidate', 'admin', 'assessor', 'hiring_manager', 'researcher'];

// Audience is a category, not a state: one neutral pill for all (DESIGN §9.5:
// colour carries meaning only). The label tells them apart.
const AUDIENCE_PILL = 'text-sy-text bg-sy-well border-transparent';
const AUDIENCE_COLOR = {
  admin: AUDIENCE_PILL,
  candidate: AUDIENCE_PILL,
  assessor: AUDIENCE_PILL,
  researcher: AUDIENCE_PILL,
  hiring_manager: AUDIENCE_PILL,
};

function AudienceBadge({ audience, t }) {
  const cls = AUDIENCE_COLOR[audience] || 'text-[color-mix(in_srgb,var(--sy-muted)_68%,var(--sy-text))] bg-transparent border-sy-line';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {t(`allReports.audience.${audience}`, { defaultValue: audience })}
    </span>
  );
}

function AudienceCheckbox({ option, checked, onChange }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
      checked ? 'border-[var(--primary)]/40 bg-[var(--primary)]/10' : 'border-[var(--divider)] hover:border-[var(--primary)]/20'
    }`}>
      <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]"
        checked={checked} onChange={(e) => onChange(option.id, e.target.checked)} />
      <div>
        <p className="text-sm font-medium text-[var(--text-primary)]">{option.label}</p>
        <p className="text-xs text-[var(--text-faint)]">{option.description}</p>
      </div>
    </label>
  );
}

// ── Candidate Reports View ──
function CandidateReports() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation('reports');
  const [sessions, setSessions] = useState([]);
  const [reports, setReports] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const sessResp = await api.get('/sessions/my/sessions');
        const candidateSessions = sessResp.data || [];

        // Reports outlive the "completed" status. A completed assessment may
        // later be marked expired/voided, but its report should remain visible.
        const reportLanguage = normalizeLanguage(localStorage.getItem('lang') || i18n.language);
        // All languages: asking for the UI language only made a report that
        // exists in the other language look "pending" after a language switch.
        // Prefer one in the UI language; the viewer generates the missing
        // language on demand when it is opened.
        const results = await mapWithConcurrency(candidateSessions, 4, (s) =>
          api.get(`/reports/session/${s.id}`));
        if (cancelled) return;
        const reportMap = {};
        results.forEach((res, i) => {
          if (res.status !== 'fulfilled') return;
          // The candidate's own report only — never the full admin one
          const own = (res.value.data || []).filter(r => r.audience_type === 'candidate');
          const pick = own.find(r => r.report_language === reportLanguage) || own[0];
          if (pick) reportMap[candidateSessions[i].id] = pick;
        });
        const reportSessionIds = new Set(Object.keys(reportMap));
        const completedSessions = candidateSessions.filter(
          (s) => s.status === 'completed' || reportSessionIds.has(s.id)
        );
        setSessions(completedSessions);
        setReports(reportMap);
      } catch {} // eslint-disable-line no-empty
      if (!cancelled) setLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [i18n.language]);

  if (loading) return <LoadingSpinner text={t('list.loading')} />;

  const sessionsWithReports = sessions.filter(s => reports[s.id]);
  const sessionsWaiting = sessions.filter(s => !reports[s.id]);

  return (
    <div className="space-y-6">
      <PageHeader title={t('list.heading')} subtitle={t('list.subtitle')} />

      {sessionsWithReports.length === 0 && sessionsWaiting.length === 0 && (
        <EmptyState
          title={t('list.empty.title')}
          description={t('list.empty.description')}
          actionLabel={t('list.empty.actionLabel')}
          onAction={() => navigate('/assessments')}
        />
      )}

      {sessionsWaiting.length > 0 && (
        <Card className="bg-[var(--surface-base)] border-[var(--divider)]">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center">
                <svg className="w-5 h-5 text-[var(--primary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">{t('list.pending.title', { count: sessionsWaiting.length })}</p>
                <p className="text-xs text-[var(--text-faint)]">{t('list.pending.body')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {sessionsWithReports.length > 0 && (
        <div className="space-y-4">
          {sessionsWithReports.map(session => {
            const report = reports[session.id];
            // Held or uninterpretable: no validity badge and no "View Report"
            // (a candidate must not see "Pass with Limits" on an unreleased
            // report); the button opens the neutral status page instead.
            const held = candidateReportState(report);
            const open = () => navigate(`/reports/${session.id}/candidate`);
            return (
              <Card key={session.id} className="bg-[var(--surface-base)] border-[var(--divider)] hover:border-[var(--primary)]/20 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
                role="button" tabIndex={0}
                onClick={open}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center">
                        <svg className="w-6 h-6 text-[var(--primary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                        </svg>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">{t('list.card.title')}</p>
                        <p className="text-xs text-[var(--text-faint)]">
                          {session.use_case === 'developmental' ? t('list.card.useCase.developmental') : t('list.card.useCase.selection')}
                          {' · '}
                          {session.completed_at ? new Date(session.completed_at).toLocaleDateString() : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {held ? (
                        <span data-testid="candidate-report-status"
                          className="inline-flex items-center rounded-full border border-[var(--divider)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                          {t(`list.card.status.${held}`)}
                        </span>
                      ) : (
                        <ValidityBadge state={report.validity_state} />
                      )}
                      {held ? (
                        <Button size="sm" variant="outline" className="font-semibold max-sm:min-h-11">
                          {t('list.card.viewStatus')}
                        </Button>
                      ) : (
                        <Button size="sm" className="rounded-full bg-sy-ink text-sy-on-ink hover:bg-sy-ink hover:brightness-115 dark:hover:brightness-90 font-semibold disabled:opacity-45 max-sm:min-h-11">
                          {t('list.card.viewReport')}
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
    </div>
  );
}

// ── Staff: browse-all reports + generate ──
function AdminReports() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, i18n } = useTranslation(['reports', 'glossary', 'common']);

  // All-reports list
  const [allReports, setAllReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const filters = useFilters({ defaults: REPORT_DEFAULTS });

  // Generate panel
  const [sessionId, setSessionId] = useState('');
  const [selectedAudiences, setSelectedAudiences] = useState(new Set(['candidate', 'admin']));
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const [generateSuccess, setGenerateSuccess] = useState('');

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports');
      setAllReports(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(translateError(err) || t('allReports.loadError'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadAll(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Admins see every audience row. Other staff open the same view whichever
  // row they click, so they get one row per assessment (the admin one).
  const isAdmin = user?.role === 'admin';
  const listed = useMemo(() => {
    const latest = latestPerAudience(allReports);
    return isAdmin ? latest : onePerSession(latest);
  }, [isAdmin, allReports]);
  const validityValues = useMemo(() => distinctValues(listed, 'validity_state'), [listed]);
  const schema = useMemo(() => buildReportSchema(validityValues), [validityValues]);
  const visible = useMemo(() => filterReports(listed, filters.values), [listed, filters.values]);

  const audienceOptions = AUDIENCE_OPTION_IDS.map((id) => ({
    id,
    label: t(`admin.list.audienceOptions.${id}.label`),
    description: t(`admin.list.audienceOptions.${id}.description`),
  }));
  function toggleAudience(id, checked) {
    setSelectedAudiences((prev) => { const next = new Set(prev); if (checked) next.add(id); else next.delete(id); return next; });
  }
  const reportLanguage = normalizeLanguage(localStorage.getItem('lang') || i18n.language);
  async function handleGenerate() {
    const id = sessionId.trim();
    if (!id || selectedAudiences.size === 0) return;
    setGenerating(true); setGenerateError(''); setGenerateSuccess('');
    const audienceParams = [...selectedAudiences].map((a) => `audiences=${a}`).join('&');
    try {
      const res = await api.post(`/reports/generate/${id}?${audienceParams}&language=${reportLanguage}`);
      const results = Array.isArray(res.data?.reports) ? res.data.reports : [];
      const failed = results.filter((r) => r.ok === false);
      const succeeded = results.filter((r) => r.ok !== false);
      if (failed.length > 0) {
        setGenerateError(failed.map((r) => r.detail).filter(Boolean).join(' '));
      }
      if (succeeded.length > 0) {
        setGenerateSuccess(t('admin.list.generate.successPrefix', { audiences: succeeded.map((r) => r.audience).join(', ') }));
        await loadAll();
      }
    } catch (err) {
      setGenerateError(translateError(err) || t('admin.list.generate.errorFallback'));
    } finally {
      setGenerating(false);
    }
  }
  const canGenerate = sessionId.trim().length > 0 && selectedAudiences.size > 0;

  function fmtDate(isoStr) {
    if (!isoStr) return '—';
    const loc = i18n.language?.startsWith('ar') ? 'ar' : 'en-US';
    return new Date(isoStr).toLocaleDateString(loc, { month: 'short', day: '2-digit', year: 'numeric' });
  }
  function camel(s) { return (s || '').replace(/_([a-z])/g, (_, c) => c.toUpperCase()); }
  // Admins open the row's own audience; every other role opens the audience
  // its policy allows (assessor → assessor, manager → hiring_manager,
  // governance → admin), whichever row was clicked.
  const openReport = (r) => {
    const audience = user?.role === 'admin' ? r.audience_type : defaultAudienceForRole(user?.role);
    navigate(`/reports/${r.session_id}/${audience}`);
  };
  // Generating needs admin or assessor rights (as in ReportViewer)
  const canGenerateReports = user?.role === 'admin' || user?.role === 'assessor';

  return (
    <div className="space-y-6">
      <PageHeader title={t('allReports.heading')} subtitle={t(user?.role === 'manager' ? 'allReports.subtitleManager' : 'allReports.subtitle')} />

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">{t('allReports.tabs.all')}</TabsTrigger>
          {canGenerateReports && <TabsTrigger value="generate">{t('allReports.tabs.generate')}</TabsTrigger>}
        </TabsList>

        <TabsContent value="all" className="mt-6 space-y-4">
          {error && <div className="rounded-[14px] border border-sy-bad/25 bg-sy-bad/10 px-3 py-2.5 text-sm text-sy-bad">{error}</div>}
          {!loading && listed.length > 0 && (
            <FilterBar schema={schema} filters={filters} t={t} shown={visible.length} total={listed.length} />
          )}
          <div className="glass-card rounded-[26px] overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-[var(--divider)] hover:bg-transparent">
                  <TableHead className="text-[var(--text-faint)]">{t('allReports.table.candidate')}</TableHead>
                  <TableHead className="text-[var(--text-faint)]">{t('allReports.table.audience')}</TableHead>
                  <TableHead className="text-[var(--text-faint)]">{t('allReports.table.useCase')}</TableHead>
                  <TableHead className="text-[var(--text-faint)]">{t('allReports.table.validity')}</TableHead>
                  <TableHead className="text-[var(--text-faint)]">{t('allReports.table.generated')}</TableHead>
                  <TableHead className="text-[var(--text-faint)] text-right">{t('allReports.table.view')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={6}><LoadingSpinner text={t('list.loading')} /></TableCell></TableRow>
                ) : listed.length === 0 ? (
                  <TableRow><TableCell colSpan={6}><EmptyState icon="◎" title={t('allReports.emptyTitle')} description={t('allReports.emptyDescription')} /></TableCell></TableRow>
                ) : visible.length === 0 ? (
                  <TableRow><TableCell colSpan={6}><EmptyState icon="◎" title={t('allReports.noMatchTitle')} description={t('allReports.noMatchDescription')} /></TableCell></TableRow>
                ) : visible.map((r) => (
                  <TableRow key={r.id} className="border-sy-line hover:bg-sy-well cursor-pointer" onClick={() => openReport(r)}>
                    <TableCell>
                      <div className="text-sm text-[var(--text-primary)] truncate max-w-[220px]">{r.subject_name || '—'}</div>
                      {r.subject_email && <div className="text-xs text-[var(--text-faint)] font-mono truncate max-w-[220px]">{r.subject_email}</div>}
                    </TableCell>
                    <TableCell><AudienceBadge audience={r.audience_type} t={t} /></TableCell>
                    <TableCell className="text-sm text-[var(--text-secondary)]">{r.use_case ? t(`glossary:useCase.${camel(r.use_case)}`, { defaultValue: r.use_case }) : '—'}</TableCell>
                    <TableCell><ValidityBadge state={r.validity_state} /></TableCell>
                    <TableCell className="text-xs text-[var(--text-faint)]">{fmtDate(r.generated_at)}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); openReport(r); }} className="max-sm:min-h-11">{t('allReports.table.view')}</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {canGenerateReports && <TabsContent value="generate" className="mt-6">
          <Card className="bg-[var(--surface-base)] border-[var(--divider)]">
            <CardHeader><CardTitle>{t('admin.list.generate.title')}</CardTitle></CardHeader>
            <CardContent className="space-y-6">
              <div className="max-w-md space-y-1.5">
                <Label htmlFor="gen-session-id">{t('admin.list.generate.sessionIdLabel')}</Label>
                <Input id="gen-session-id" placeholder={t('admin.list.generate.sessionIdPlaceholder')} value={sessionId}
                  onChange={(e) => setSessionId(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && canGenerate && handleGenerate()} />
              </div>
              <div className="space-y-2">
                <Label>{t('admin.list.generate.audiencesLabel')}</Label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {audienceOptions.map((opt) => (
                    <AudienceCheckbox key={opt.id} option={opt} checked={selectedAudiences.has(opt.id)} onChange={toggleAudience} />
                  ))}
                </div>
              </div>
              <Button onClick={handleGenerate} disabled={generating || !canGenerate}
                className="rounded-full bg-sy-ink text-sy-on-ink hover:bg-sy-ink hover:brightness-115 dark:hover:brightness-90 font-semibold disabled:opacity-45 max-sm:min-h-11">
                {generating ? t('admin.list.generate.submitting') : t('admin.list.generate.submit')}
              </Button>
              {generateSuccess && <div className="rounded-[14px] border border-sy-good/25 bg-sy-good/10 px-3 py-2.5 text-sm text-sy-good">{generateSuccess}</div>}
              {generateError && <div className="rounded-[14px] border border-sy-bad/25 bg-sy-bad/10 px-3 py-2.5 text-sm text-sy-bad">{generateError}</div>}
            </CardContent>
          </Card>
        </TabsContent>}
      </Tabs>
    </div>
  );
}

// ── Main export: route by role ──
export default function ReportList() {
  const { user } = useAuth();
  // Staff browse all reports; managers too (they used to fall into the
  // candidate list). Analytics never reaches /reports (route guard).
  const isStaff = ['admin', 'assessor', 'governance', 'analytics', 'manager'].includes(user?.role);

  if (isStaff) return <AdminReports />;
  return <CandidateReports />;
}
