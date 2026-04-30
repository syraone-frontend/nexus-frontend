/**
 * ReportList.jsx
 * Role-aware report page:
 * - Candidates: see their own reports automatically
 * - Admins: generate + manage reports for any session
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/http';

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
const AUDIENCE_OPTION_IDS = ['candidate', 'admin', 'assessor', 'researcher'];

function AudienceCheckbox({ option, checked, onChange }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
      checked ? 'border-[#2DB4A5]/40 bg-[#2DB4A5]/10' : 'border-[var(--divider)] hover:border-[#2DB4A5]/20'
    }`}>
      <input type="checkbox" className="mt-0.5 size-4 accent-[#2DB4A5]"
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
  const { t } = useTranslation('reports');
  const [sessions, setSessions] = useState([]);
  const [reports, setReports] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const sessResp = await api.get('/sessions/my/sessions');
        const completedSessions = (sessResp.data || []).filter(s => s.status === 'completed');
        setSessions(completedSessions);

        // Load reports for each completed session
        const reportMap = {};
        for (const s of completedSessions) {
          try {
            const repResp = await api.get(`/reports/session/${s.id}`);
            const candidateReports = (repResp.data || []).filter(r => r.audience_type === 'candidate');
            if (candidateReports.length > 0) {
              reportMap[s.id] = candidateReports[0];
            }
          } catch {}
        }
        setReports(reportMap);
      } catch {}
      setLoading(false);
    }
    load();
  }, []);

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
              <div className="w-10 h-10 rounded-xl bg-[#2DB4A5]/10 flex items-center justify-center">
                <svg className="w-5 h-5 text-[#2DB4A5]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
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
            return (
              <Card key={session.id} className="bg-[var(--surface-base)] border-[var(--divider)] hover:border-[#2DB4A5]/20 cursor-pointer"
                onClick={() => navigate(`/reports/${session.id}/candidate`)}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-[#2DB4A5]/10 flex items-center justify-center">
                        <svg className="w-6 h-6 text-[#2DB4A5]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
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
                      <ValidityBadge state={report.validity_state} />
                      <Button size="sm" className="bg-[#2DB4A5] text-white hover:bg-[#1A968A] font-semibold">
                        {t('list.card.viewReport')}
                      </Button>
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

// ── Admin Reports View ──
function AdminReports() {
  const navigate = useNavigate();
  const { t } = useTranslation('reports');
  const [sessionId, setSessionId] = useState('');
  const [selectedAudiences, setSelectedAudiences] = useState(new Set(['candidate', 'admin']));
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const [generateSuccess, setGenerateSuccess] = useState('');
  const [reports, setReports] = useState(null);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState('');

  const audienceOptions = AUDIENCE_OPTION_IDS.map((id) => ({
    id,
    label: t(`admin.list.audienceOptions.${id}.label`),
    description: t(`admin.list.audienceOptions.${id}.description`),
  }));

  function toggleAudience(id, checked) {
    setSelectedAudiences(prev => {
      const next = new Set(prev);
      checked ? next.add(id) : next.delete(id);
      return next;
    });
  }

  const loadReports = useCallback(async (sid) => {
    const id = (sid ?? sessionId).trim();
    if (!id) return;
    setListLoading(true);
    setListError('');
    setReports(null);
    try {
      const res = await api.get(`/reports/session/${id}`);
      setReports(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setListError(err.response?.data?.detail || t('admin.list.viewExisting.errorFallback'));
    } finally {
      setListLoading(false);
    }
  }, [sessionId, t]);

  async function handleGenerate() {
    const id = sessionId.trim();
    if (!id || selectedAudiences.size === 0) return;
    setGenerating(true);
    setGenerateError('');
    setGenerateSuccess('');
    const audienceParams = [...selectedAudiences].map(a => `audiences=${a}`).join('&');
    try {
      await api.post(`/reports/generate/${id}?${audienceParams}`);
      setGenerateSuccess(t('admin.list.generate.successPrefix', { audiences: [...selectedAudiences].join(', ') }));
      await loadReports(id);
    } catch (err) {
      setGenerateError(err.response?.data?.detail || t('admin.list.generate.errorFallback'));
    } finally {
      setGenerating(false);
    }
  }

  function handleView(report) {
    navigate(`/reports/${sessionId.trim()}/${report.audience_type}`);
  }

  const canGenerate = sessionId.trim().length > 0 && selectedAudiences.size > 0;

  return (
    <div className="max-w-5xl space-y-8">
      <PageHeader title={t('admin.list.heading')} subtitle={t('admin.list.subtitle')} />

      <Tabs defaultValue="generate">
        <TabsList>
          <TabsTrigger value="generate">{t('admin.list.tabs.generateNew')}</TabsTrigger>
          <TabsTrigger value="list">{t('admin.list.tabs.viewExisting')}</TabsTrigger>
        </TabsList>

        <TabsContent value="generate" className="mt-6">
          <Card className="bg-[var(--surface-base)] border-[var(--divider)]">
            <CardHeader><CardTitle>{t('admin.list.generate.title')}</CardTitle></CardHeader>
            <CardContent className="space-y-6">
              <div className="max-w-md space-y-1.5">
                <Label htmlFor="gen-session-id">{t('admin.list.generate.sessionIdLabel')}</Label>
                <Input id="gen-session-id" placeholder={t('admin.list.generate.sessionIdPlaceholder')} value={sessionId}
                  onChange={e => setSessionId(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && canGenerate && handleGenerate()} />
              </div>
              <div className="space-y-2">
                <Label>{t('admin.list.generate.audiencesLabel')}</Label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {audienceOptions.map(opt => (
                    <AudienceCheckbox key={opt.id} option={opt}
                      checked={selectedAudiences.has(opt.id)} onChange={toggleAudience} />
                  ))}
                </div>
              </div>
              <Button onClick={handleGenerate} disabled={generating || !canGenerate}
                className="bg-[#2DB4A5] text-white hover:bg-[#1A968A] font-semibold">
                {generating ? t('admin.list.generate.submitting') : t('admin.list.generate.submit')}
              </Button>
              {generateSuccess && <div className="rounded-md border border-emerald-400/20 bg-emerald-400/10 px-3 py-2.5 text-sm text-emerald-400">{generateSuccess}</div>}
              {generateError && <div className="rounded-md border border-rose-400/20 bg-rose-400/10 px-3 py-2.5 text-sm text-rose-400">{generateError}</div>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="list" className="mt-6 space-y-5">
          <Card className="bg-[var(--surface-base)] border-[var(--divider)]">
            <CardHeader><CardTitle>{t('admin.list.viewExisting.title')}</CardTitle></CardHeader>
            <CardContent>
              <div className="flex items-end gap-3">
                <div className="flex-1 max-w-md space-y-1.5">
                  <Label htmlFor="list-session-id">{t('admin.list.generate.sessionIdLabel')}</Label>
                  <Input id="list-session-id" placeholder={t('admin.list.generate.sessionIdPlaceholder')} value={sessionId}
                    onChange={e => setSessionId(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && sessionId.trim() && loadReports()} />
                </div>
                <Button onClick={() => loadReports()} disabled={listLoading || !sessionId.trim()} variant="outline">
                  {listLoading ? t('admin.list.viewExisting.submitting') : t('admin.list.viewExisting.submit')}
                </Button>
              </div>
              {listError && <div className="mt-4 rounded-md border border-rose-400/20 bg-rose-400/10 px-3 py-2.5 text-sm text-rose-400">{listError}</div>}
            </CardContent>
          </Card>

          {reports !== null && (
            <Card className="bg-[var(--surface-base)] border-[var(--divider)]">
              <CardHeader className="border-b border-[var(--divider)] pb-3">
                <CardTitle className="text-sm">
                  {reports.length === 0 ? t('admin.list.viewExisting.noneFound') : t('admin.list.viewExisting.countLabel', { count: reports.length })}
                </CardTitle>
              </CardHeader>
              {reports.length > 0 ? (
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="pl-5 text-xs">{t('admin.list.table.reportId')}</TableHead>
                        <TableHead className="text-xs">{t('admin.list.table.audience')}</TableHead>
                        <TableHead className="text-xs">{t('admin.list.table.validity')}</TableHead>
                        <TableHead className="text-xs">{t('admin.list.table.generated')}</TableHead>
                        <TableHead className="pr-5 text-right text-xs" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reports.map(r => (
                        <TableRow key={r.id} className="cursor-pointer hover:bg-transparent" onClick={() => handleView(r)}>
                          <TableCell className="pl-5 font-mono text-xs text-[var(--text-faint)]">{r.id?.slice(0, 8)}</TableCell>
                          <TableCell className="text-xs capitalize text-[var(--text-muted)]">{r.audience_type}</TableCell>
                          <TableCell><ValidityBadge state={r.validity_state} /></TableCell>
                          <TableCell className="text-xs text-[var(--text-faint)]">{r.generated_at ? new Date(r.generated_at).toLocaleString() : '—'}</TableCell>
                          <TableCell className="pr-5 text-right">
                            <Button size="sm" variant="outline" onClick={e => { e.stopPropagation(); handleView(r); }}>{t('admin.list.table.view')}</Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              ) : (
                <CardContent className="py-10 text-center text-sm text-[var(--text-faint)]">{t('admin.list.viewExisting.emptyState')}</CardContent>
              )}
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── Main export: route by role ──
export default function ReportList() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'assessor' || user?.role === 'governance' || user?.role === 'analytics';

  if (isAdmin) return <AdminReports />;
  return <CandidateReports />;
}
