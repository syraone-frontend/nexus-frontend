// Development Plan — turn a candidate's lowest 3 dimensions into a
// concrete, saveable growth plan with suggested actions per dimension.
// Backend: POST/GET /api/v1/dev-plans (per-user, per-session upsert).
// Falls through to session-local edits if no user is authenticated.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { getBestSessionReport, dedupeReportsBySession } from '@/api/sessionReport';
import { useAssessmentNames, withAssessmentNames } from '@/api/assessmentNames';
import CandidateAssessmentName from '@/components/common/CandidateAssessmentName';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import { PICKER_FILTER_SCHEMA, PICKER_DEFAULTS, filterPicks } from '@/lib/pickerFilters';
import { isMeasuredDimension, scoreValue } from '@/pages/Reports/dimensionVisibility';
import SessionDevPlans from './SessionDevPlans';

// Convert "D1-CE" -> "d1Ce" for glossary lookup.
function dimToGlossaryKey(code) {
  if (!code || typeof code !== 'string') return code;
  const [domain, suffix] = code.split('-');
  if (!suffix) return code;
  return `${domain.toLowerCase()}${suffix.charAt(0).toUpperCase()}${suffix.slice(1).toLowerCase()}`;
}

// Suggested actions per dimension — short menu of evidence-based interventions
const ACTIONS = {
  'D1-CE': ['Adopt a weekly commitments review', 'Batch similar tasks into focused blocks', 'Track slippage in a visible log for a month'],
  'D1-EO': ['Read one paper per week outside your field', 'Run a small experiment on a settled team practice', 'Interview 3 people in adjacent disciplines about their workflows'],
  'D1-ES': ['Protect 30 min of morning stillness for 3 weeks', 'Name-the-emotion practice after difficult meetings', 'Physical grounding routine before escalated calls'],
  'D1-IN': ['Write 3 ethical judgement calls from your month; re-examine them', 'Seek a mentor known for integrity; debrief one hard call', 'Disclose one conflict of interest you’ve been avoiding'],
  'D1-IO': ['Schedule 1:1s with 3 colleagues outside your immediate team', 'Close every 1:1 with a 2-minute check-in on them first', 'Volunteer for a cross-functional ritual'],
  'D1-SA': ['Toastmasters / internal speaking practice, 4 sessions', 'In every meeting, state one contrary opinion', 'Ask for the room in at least one meeting per week'],
  'D2-AR': ['Work through one structured problem-solving framework weekly', 'Pair with a strong reasoner on a real project', 'Practice first-principles decomposition on recurring decisions'],
  'D2-DC': ['Document decision trees for 3 real decisions', 'Force yourself to list 3 downsides before committing', 'Post-mortem each major call within 2 weeks'],
  'D2-LA': ['Set a 30-day learning sprint with a public artefact', 'Actively seek feedback mid-sprint, not only after', 'Teach what you learned to a peer within 2 weeks'],
  'D2-NR': ['One data-literacy course over 6 weeks', 'Rebuild one report from the raw numbers yourself', 'Question one number presented to you in every meeting'],
  'D2-SST':['Draw system maps for 3 recurring issues', 'Trace an upstream cause 3 hops back before responding', 'Find a systems-thinking mentor and debrief monthly'],
  'D2-VR': ['Write more — one substantive internal memo per month', 'Read aloud tricky sentences before sending', 'Take one communication course focused on precision'],
  'D3-AD': ['Set a quarterly stretch goal your manager wouldn’t set for you', 'Commit publicly to a peer accountability partner', 'Track leading indicators, not lagging ones'],
  'D3-AF': ['Invest in 2 deep workplace friendships this quarter', 'Protect social rituals instead of skipping them', 'Mentor one person — affiliation through giving'],
  'D3-AUD':['Negotiate one area where you have full latitude', 'Start a side-project where you own end-to-end', 'Identify and escalate a bottleneck to your autonomy'],
  'D3-ID': ['Seek one cross-functional outcome to move in 90 days', 'Map who the real decision-makers are for your work', 'Practice making asks, not suggestions'],
  'D3-LD': ['Block weekly learning time on the calendar — protect it', 'Join one technical deep-dive outside your core skill', 'Commit to publishing one reflection per month'],
  'D3-PU': ['Write a working "why" statement for your current role', 'Talk to 3 people whose work you admire; compare what drives them', 'Align one week’s calendar against your purpose'],
  'D3-RO': ['Decouple self-worth from recognition for a month — journal reactions', 'Ask for feedback on process, not outcome', 'Work once without telling anyone what you did'],
  'D3-SD': ['Try one small controlled risk weekly', 'Maintain an emergency fund / runway so risk is cheaper', 'Shadow someone working in a more volatile role'],
  'D4-RC': ['Daily 10-min reflective practice for 30 days', 'Identify and use 3 personal recovery rituals', 'Protect sleep as the #1 resilience lever'],
  'D4-RM': ['Repair one frayed workplace relationship this quarter', 'Use LARA framework in charged conversations', 'Ask for relationship feedback from a peer you trust'],
  'D4-SA': ['Keep an emotions journal for 30 days', 'Schedule 360° feedback with 5 colleagues', 'Name the feeling before the action every morning'],
  'D4-SO': ['Observe meetings silently for first 10 min before contributing', 'Practice reading micro-expressions in low-stakes settings', 'Debrief with a peer after tough meetings'],
  'D4-SR': ['Pause-then-respond protocol for escalated messages (4h rule)', 'Breathwork before difficult conversations', 'Identify your top 3 triggers and pre-commit responses'],
  'D4-TC': ['Volunteer for one team effort where you play a supporting role', 'Explicitly credit collaborators in public moments', 'Hold one project retrospective this quarter'],
  'D5-AD': ['Take on an assignment outside your comfort zone for 30 days', 'Practice shipping incomplete work and iterating', 'Shadow someone operating in high-change environments'],
  'D5-CC': ['Start a new ritual in your team (DRI: you)', 'Document an unwritten norm and propose an improvement', 'Onboard the next new hire personally'],
  'D5-CI': ['One presentation / written memo per month', 'Record yourself and review the recording', 'Peer-review your most important comms before sending'],
  'D5-ED': ['Adopt a single source of truth for your commitments', 'Review + re-prioritize every Monday morning', 'Disable one notification channel this week'],
  'D5-JDQ':['Write a one-pager for every significant call — include dissenting views', 'Seek pre-mortems on decisions before committing', 'Track decision-quality not just outcome'],
  'D5-LE': ['Run one team offsite / direction-setting session', 'Practice narrative leadership — craft a 90-day story', 'Decide one call publicly and own the outcome'],
  'D5-TC': ['Adopt a "team-first" ritual (e.g. handoff docs)', 'Take on one task that benefits others more than you', 'Build one new team workflow that persists beyond you'],
  'D5-WS': ['Test a different work rhythm for 2 weeks (deep-work blocks, etc.)', 'Pair with someone whose work style differs', 'Audit your calendar for 1 week; prune anti-patterns'],
};

export default function DevelopmentPlan() {
  const { sessionId } = useParams();
  // Remount per session so no plan, report or pending autosave carries over
  // from the previously opened session.
  return <DevelopmentPlanPage key={sessionId ?? 'picker'} />;
}

function DevelopmentPlanPage() {
  const { t, i18n } = useTranslation('reports');
  const dimLabel = (code) => t(`glossary:dimension.name.${dimToGlossaryKey(code)}`, { defaultValue: code });
  // ACTIONS catalog (intervention strings) intentionally stays in English source —
  // these are bespoke evidence-based interventions; the Arabic catalog will be
  // authored separately by L&D specialists.
  const { sessionId } = useParams();
  const [report, setReport] = useState(null);
  const [reports, setReports] = useState(null);
  const [error, setError] = useState('');
  const [plan, setPlan] = useState({});

  const pickFilters = useFilters({ defaults: PICKER_DEFAULTS });
  const assessmentNames = useAssessmentNames(!sessionId);
  const visiblePicks = useMemo(
    () => filterPicks(withAssessmentNames(reports || [], assessmentNames), pickFilters.values),
    [reports, assessmentNames, pickFilters.values],
  );
  const [planId, setPlanId] = useState(null);
  const [horizon, setHorizon] = useState('90');
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | error
  // Bumped after each autosave so the session's plan list re-reads
  const [savedTick, setSavedTick] = useState(0);
  const saveTimerRef = useRef(null);
  // Body of the autosave waiting for the debounce; flushed if the page unmounts first.
  const pendingSaveRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(saveTimerRef.current);
      if (pendingSaveRef.current) {
        api.post('/dev-plans', pendingSaveRef.current).catch(() => {});
        pendingSaveRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!sessionId) {
      api.get('/reports')
        .then(r => { if (!cancelled) setReports(dedupeReportsBySession(Array.isArray(r.data) ? r.data : (r.data?.reports || []))); })
        .catch(e => { if (!cancelled) { setReports([]); setError(translateError(e) || t('devPlan.errors.loadReport')); } });
      return () => { cancelled = true; };
    }
    // Load the session's report + any existing plan for the current user.
    getBestSessionReport(sessionId, ['admin', 'assessor'], i18n.language)
      .then(r => { if (!cancelled) setReport(r); })
      .catch(e => { if (!cancelled) setError(e.code === 'NO_FULL_REPORT' ? t('devPlan.errors.noFullReport') : (translateError(e) || t('devPlan.errors.loadReport'))); });
    api.get(`/dev-plans/mine/${sessionId}`).then(r => {
      if (!cancelled && r.data) {
        setPlan(r.data.entries || {});
        setHorizon(String(r.data.horizon_days || 90));
        setPlanId(r.data.id);
      }
    }).catch(() => { /* no existing plan */ });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, i18n.language]);

  // Debounced autosave — every change schedules a POST 800ms later.
  function scheduleSave(nextPlan, nextHorizon) {
    if (!sessionId) return;
    clearTimeout(saveTimerRef.current);
    pendingSaveRef.current = {
      session_id: sessionId,
      horizon_days: Number(nextHorizon || horizon),
      entries: nextPlan,
    };
    setSaveState('saving');
    saveTimerRef.current = setTimeout(async () => {
      const body = pendingSaveRef.current;
      pendingSaveRef.current = null;
      try {
        const r = await api.post('/dev-plans', body);
        if (!mountedRef.current) return;
        setPlanId(r.data.id);
        setSavedTick((n) => n + 1);
        setSaveState('saved');
        setTimeout(() => { if (mountedRef.current) setSaveState('idle'); }, 1200);
      } catch {
        if (mountedRef.current) setSaveState('error');
      }
    }, 800);
  }

  // Own plan archived from the list below: drop the editor's copy and any
  // queued autosave, or the next edit would silently re-create the plan.
  function handlePlanArchived(archived) {
    if (archived?.id && planId && archived.id !== planId) return;
    clearTimeout(saveTimerRef.current);
    pendingSaveRef.current = null;
    setPlan({});
    setPlanId(null);
    setSaveState('idle');
  }

  const visibleDims = useMemo(() => {
    if (!report) return [];
    const dims = report.layer_b?.dimensions || [];
    return dims.filter(isMeasuredDimension);
  }, [report]);

  const focusAreas = useMemo(() => {
    if (!visibleDims.length) return [];
    return [...visibleDims].sort((a, b) => scoreValue(a) - scoreValue(b)).slice(0, 3);
  }, [visibleDims]);

  function togglePicked(dimId, action) {
    setPlan((prev) => {
      const next = { ...prev };
      next[dimId] = next[dimId] || { actions: [], notes: '' };
      const list = next[dimId].actions;
      next[dimId].actions = list.includes(action) ? list.filter(a => a !== action) : [...list, action];
      scheduleSave(next, horizon);
      return next;
    });
  }
  function setNotes(dimId, notes) {
    setPlan((prev) => {
      const next = { ...prev };
      next[dimId] = next[dimId] || { actions: [], notes: '' };
      next[dimId].notes = notes;
      scheduleSave(next, horizon);
      return next;
    });
  }
  function updateHorizon(h) {
    setHorizon(h);
    scheduleSave(plan, h);
  }

  const subject = report?.layer_a?.subject_name || t('devPlan.subjectFallback');

  function exportPlan() {
    const lines = [
      t('devPlan.export.title', { subject }),
      t('devPlan.export.session', { sessionId }),
      t('devPlan.export.horizon', { n: horizon }),
      t('devPlan.export.generated', { date: new Date().toLocaleString(i18n.language) }),
      '',
    ];
    for (const d of focusAreas) {
      const entry = plan[d.dimension_id] || { actions: [], notes: '' };
      lines.push(`◆ ${dimLabel(d.dimension_id)} — ${t('devPlan.export.scoreLine', { score: Math.round(scoreValue(d)) })}`);
      entry.actions.forEach(a => lines.push(`  [ ] ${a}`));
      if (entry.notes) lines.push(`  ${t('devPlan.export.notesPrefix')} ${entry.notes}`);
      lines.push('');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dev-plan-${(sessionId || 'session').slice(0, 8)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!sessionId) {
    return (
      <div className="space-y-8 max-w-4xl">
        <PageHeader title={t('devPlan.pickerTitle')} subtitle={t('devPlan.pickerSubtitle')} glowColor="amber" />
        {reports === null && <p className="text-sm text-[var(--text-faint)]">{t('devPlan.loading')}</p>}
        {reports && reports.length === 0 && (
          <EmptyState
            icon="◇"
            title={t('devPlan.noReports')}
            description={t('devPlan.noReportsDesc', { defaultValue: 'Development plans are built from a candidate’s completed assessment. None are ready yet.' })}
          />
        )}
        {reports && reports.length > 0 && (
          <>
            <FilterBar schema={PICKER_FILTER_SCHEMA} filters={pickFilters} t={t} shown={visiblePicks.length} total={reports.length} />
            {visiblePicks.length === 0
              ? <p className="text-sm text-[var(--text-faint)]">{t('pickerFilters.noMatch', { defaultValue: 'No candidates match.' })}</p>
              : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {visiblePicks.slice(0, 40).map(r => (
                    <Link key={r.session_id} to={`/dev-plan/${r.session_id}`} className="glass-card p-4 hover-float block">
                      <div><CandidateAssessmentName name={r.subject_name || '—'} assessment={r.assessment_name} /></div>
                      <div className="text-[10px] text-[var(--text-faint)] font-mono tracking-wider uppercase mt-1">
                        {(r.use_case || '').replace(/_/g, ' ')} · {r.session_id.slice(0, 8)}
                      </div>
                    </Link>
                  ))}
                </div>
              )
            }
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader title={t('devPlan.titleFor', { subject })} subtitle={t('devPlan.subtitle')} glowColor="amber" />

      <div className="flex items-center gap-4">
        <Button onClick={exportPlan} variant="outline" size="sm">{t('devPlan.actions.exportTxt')}</Button>
        <Link to={`/reports/${sessionId}/admin`} className="text-xs text-amber-400 hover:text-amber-300 tracking-wider uppercase font-mono">{t('devPlan.actions.backToReport')}</Link>
        <div className="ml-auto flex items-center gap-3">
          <span className={`text-[10px] font-mono tracking-widest transition-opacity ${saveState === 'idle' ? 'opacity-0' : 'opacity-100'} ${
            saveState === 'saving' ? 'text-[var(--text-faint)]' :
            saveState === 'saved' ? 'text-emerald-400' :
            saveState === 'error' ? 'text-rose-400' : 'text-[var(--text-faint)]'
          }`}>
            {saveState === 'saving' ? t('devPlan.saveStatus.saving') : saveState === 'saved' ? t('devPlan.saveStatus.saved') : saveState === 'error' ? t('devPlan.saveStatus.error') : ''}
          </span>
          <span className="text-xs text-[var(--text-faint)]">{t('devPlan.horizon.label')}</span>
          {['30', '60', '90'].map(h => (
            <button key={h} onClick={() => updateHorizon(h)} className={`text-[10px] px-2.5 py-1 rounded-full border tracking-widest font-mono ${horizon === h ? 'bg-amber-400/15 border-amber-400/40 text-amber-400' : 'border-white/10 text-[var(--text-faint)]'}`}>
              {t('devPlan.horizon.days', { n: h })}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-xs text-rose-400">{error}</p>}
      {!report && !error && <p className="text-sm text-[var(--text-faint)]">{t('devPlan.loadingReport')}</p>}

      <SessionDevPlans sessionId={sessionId} refreshKey={savedTick} onArchived={handlePlanArchived} />

      {focusAreas.length > 0 && focusAreas.map(d => {
        const entry = plan[d.dimension_id] || { actions: [], notes: '' };
        const available = ACTIONS[d.dimension_id] || [];
        return (
          <Card key={d.dimension_id} className="bg-transparent border-white/[0.08]">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-white/[0.06]">
                <Badge variant="outline" className="border-rose-400/40 text-rose-400 font-mono text-[10px]">{d.dimension_id}</Badge>
                <span className="text-base font-medium text-[var(--text-primary)] flex-1">{dimLabel(d.dimension_id)}</span>
                <span className="text-2xl font-mono text-rose-400">{Math.round(scoreValue(d))}</span>
                <span className="text-[10px] text-[var(--text-faint)]">/ 100</span>
              </div>

              <div className="space-y-2">
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest">{t('devPlan.card.interventionsLabel')}</p>
                {available.map(action => {
                  const picked = entry.actions.includes(action);
                  return (
                    <label key={action} className={`flex items-start gap-3 p-3 rounded border cursor-pointer transition-colors ${picked ? 'border-emerald-400/40 bg-emerald-400/[0.04]' : 'border-white/[0.06] hover:border-white/[0.12]'}`}>
                      <input
                        type="checkbox"
                        checked={picked}
                        onChange={() => togglePicked(d.dimension_id, action)}
                        className="mt-0.5 accent-emerald-400"
                      />
                      <span className={`text-sm leading-relaxed flex-1 ${picked ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
                        {action}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="space-y-2">
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest">{t('devPlan.card.notesLabel')}</p>
                <textarea
                  rows={2}
                  value={entry.notes}
                  onChange={(e) => setNotes(d.dimension_id, e.target.value)}
                  placeholder={t('devPlan.card.notesPlaceholder')}
                  className="w-full p-3 rounded border border-white/[0.06] bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-faint)] focus:outline-none focus:border-amber-400/40"
                />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
