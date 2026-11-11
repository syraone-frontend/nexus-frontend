// Interview Guide Generator — auto-build behavioral questions per candidate
// Given a session's scored report, pick questions that (a) probe the candidate's
// weakest dimensions to uncover risk and (b) validate their strongest ones
// with live evidence. Each question maps to a dimension + intent + rubric.
import { useEffect, useMemo, useState } from 'react';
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

// Question bank — one behavioral probe per dimension. Each question is
// paired with a rubric and a flag indicating whether the intent is to
// validate (high scorer) or probe (low scorer).
const QUESTION_BANK = {
  'D1-CE': 'Walk me through a quarter where you had three overlapping commitments. Which slipped, and what did you do about the one that didn’t?',
  'D1-EO': 'Tell me about a time you championed a new method inside a team that preferred the old one. What convinced them (or didn’t)?',
  'D1-ES': 'Describe a work week where multiple things went wrong in quick succession. How did you show up by Friday?',
  'D1-IN': 'Give an example where being straightforward cost you something. How did you decide it was worth it?',
  'D1-IO': 'Describe a moment when a colleague needed support and no one else was stepping in. What did you do and what changed?',
  'D1-SA': 'Walk me through a meeting where you changed the room’s direction on something important. What did you say and how did people react?',
  'D2-AR': 'Describe a problem no one on your team had seen before. How did you structure the way you broke it down?',
  'D2-DC': 'Tell me about a decision with real tradeoffs where the right path wasn’t obvious. How did you weigh it?',
  'D2-LA': 'Share a skill you had to pick up under pressure in the last year. How did you go about it, and how do you know you got good at it?',
  'D2-NR': 'Describe the last time a number you were given didn’t add up. What did you do to understand what the correct picture was?',
  'D2-SST':'Give an example of seeing a connection across two parts of the business that others were treating separately. What happened?',
  'D2-VR': 'Tell me about a communication that went sideways because of how it was worded, not what it said. What did you learn?',
  'D3-AD': 'Describe a stretch goal you set yourself that your manager wouldn’t have set for you. Did you hit it?',
  'D3-AF': 'Tell me about a work relationship that mattered to you. What did you invest in it?',
  'D3-AUD':'Describe a time a process or manager felt too constraining. What did you do about it?',
  'D3-ID': 'Share an example of moving an outcome in the organisation where you didn’t have formal authority.',
  'D3-LD': 'What’s something non-obvious you taught yourself in the last year? Why that?',
  'D3-PU': 'When have you turned down (or slowed) an attractive opportunity because it didn’t feel like the right direction? What tipped it?',
  'D3-RO': 'Tell me about a reward or recognition that genuinely motivated you — and one that didn’t. What’s the difference for you?',
  'D3-SD': 'Describe a moment you had to choose between a stable path and one with more volatility. How did you decide?',
  'D4-RC': 'Tell me about the hardest professional setback of the last year. What did the recovery look like, week by week?',
  'D4-RM': 'Describe a relationship at work you had to repair after real tension. How did you re-establish trust?',
  'D4-SA': 'Share an example where feedback surprised you. What did you do with it?',
  'D4-SO': 'Tell me about a time you picked up on something important that wasn’t being said in a meeting.',
  'D4-SR': 'Describe a moment you caught yourself about to react emotionally and chose to respond differently. What helped?',
  'D4-TC': 'Walk me through a team effort where you played a supporting role. What did you contribute and how did the team do?',
  'D5-AD': 'Tell me about a quarter where priorities shifted twice. How did you keep your work coherent?',
  'D5-CC': 'Describe something you changed about your team’s culture — rituals, norms, language. What did it lead to?',
  'D5-CI': 'Share a communication you had to tailor to three different audiences in quick succession. How did you adjust?',
  'D5-ED': 'Walk me through a project where execution was hard but the plan was clear. What kept it on track?',
  'D5-JDQ':'Describe a judgement call you had to make with incomplete information that still had to be the right one.',
  'D5-LE': 'Tell me about a moment you set direction when the team was unsure. How did you do it?',
  'D5-TC': 'Share a team outcome you contributed to that wouldn’t have happened without your specific role in it.',
  'D5-WS': 'Describe how you actually organise your work week. What would someone who worked next to you for a month notice?',
};

// Convert "D1-CE" -> "d1Ce" for glossary lookup.
function dimToGlossaryKey(code) {
  if (!code || typeof code !== 'string') return code;
  const [domain, suffix] = code.split('-');
  if (!suffix) return code;
  return `${domain.toLowerCase()}${suffix.charAt(0).toUpperCase()}${suffix.slice(1).toLowerCase()}`;
}

function bandFor(s) {
  if (s >= 65) return 'strong';
  if (s >= 40) return 'moderate';
  return 'developing';
}

export default function InterviewGuide() {
  const { t, i18n } = useTranslation('reports');
  const dimLabel = (code) => t(`glossary:dimension.name.${dimToGlossaryKey(code)}`, { defaultValue: code });
  const bandLabel = (band) => t(`viewer.bands.${band}`, { defaultValue: band });
  // QUESTION_BANK strings remain in English source (interviewer-facing prompts).
  // The Arabic build of this catalog is tracked separately — translating
  // behavioral probes well requires native interview expertise.
  const { sessionId } = useParams();
  const [report, setReport] = useState(null);
  const [reports, setReports] = useState(null);
  const [error, setError] = useState('');
  // eslint-disable-next-line no-unused-vars -- kept for future use (session picker state)
  const [picked, setPicked] = useState(sessionId || '');

  const pickFilters = useFilters({ defaults: PICKER_DEFAULTS });
  const assessmentNames = useAssessmentNames(!sessionId);
  const visiblePicks = useMemo(
    () => filterPicks(withAssessmentNames(reports || [], assessmentNames), pickFilters.values),
    [reports, assessmentNames, pickFilters.values],
  );

  useEffect(() => {
    if (!sessionId) {
      api.get('/reports')
        .then(r => setReports(dedupeReportsBySession(Array.isArray(r.data) ? r.data : (r.data?.reports || []))))
        .catch(e => { setReports([]); setError(translateError(e) || t('interviewGuide.errors.loadReport')); });
      return;
    }
    getBestSessionReport(sessionId, ['admin', 'assessor'], i18n.language).then(setReport).catch(e => setError(e.code === 'NO_FULL_REPORT' ? t('interviewGuide.errors.noFullReport') : (translateError(e) || t('interviewGuide.errors.loadReport'))));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, i18n.language]);

  const visibleDims = useMemo(() => {
    if (!report) return [];
    const dims = report.layer_b?.dimensions || [];
    return dims.filter(isMeasuredDimension);
  }, [report]);

  const probes = useMemo(() => {
    if (!visibleDims.length) return [];
    return [...visibleDims].sort((a, b) => scoreValue(a) - scoreValue(b)).slice(0, 3);
  }, [visibleDims]);

  const validations = useMemo(() => {
    if (!visibleDims.length) return [];
    return [...visibleDims].sort((a, b) => scoreValue(b) - scoreValue(a)).slice(0, 3);
  }, [visibleDims]);

  const subject = report?.layer_a?.subject_name || report?.subject_name || t('interviewGuide.subjectFallback');

  function downloadText() {
    const lines = [
      t('interviewGuide.export.title', { subject }),
      t('interviewGuide.export.session', { sessionId }),
      t('interviewGuide.export.generated', { date: new Date().toLocaleString(i18n.language) }),
      '',
      t('interviewGuide.export.validateHeading'),
      '',
    ];
    for (const d of validations) {
      lines.push(`◆ ${dimLabel(d.dimension_id)} — ${t('interviewGuide.export.scoreLine', { score: Math.round(scoreValue(d)), band: bandLabel(bandFor(scoreValue(d))) })}`);
      lines.push(`  ${t('interviewGuide.export.questionPrefix')} ${QUESTION_BANK[d.dimension_id] || t('interviewGuide.export.customProbe', { dim: d.dimension_id })}`);
      lines.push(`  ${t('interviewGuide.export.rubricPrefix')} ${t('interviewGuide.export.rubricBody')}`);
      lines.push('');
    }
    lines.push(t('interviewGuide.export.probeHeading'), '');
    for (const d of probes) {
      lines.push(`◆ ${dimLabel(d.dimension_id)} — ${t('interviewGuide.export.scoreLine', { score: Math.round(scoreValue(d)), band: bandLabel(bandFor(scoreValue(d))) })}`);
      lines.push(`  ${t('interviewGuide.export.questionPrefix')} ${QUESTION_BANK[d.dimension_id] || t('interviewGuide.export.customProbe', { dim: d.dimension_id })}`);
      lines.push(`  ${t('interviewGuide.export.watchPrefix')} ${t('interviewGuide.export.watchBody')}`);
      lines.push('');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `interview-guide-${(sessionId || 'session').slice(0, 8)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!sessionId) {
    return (
      <div className="space-y-8 max-w-4xl">
        <PageHeader title={t('interviewGuide.pickerTitle')} subtitle={t('interviewGuide.pickerSubtitle')} glowColor="amber" />
        {reports === null && <p className="text-sm text-[var(--text-faint)]">{t('interviewGuide.loadingReports')}</p>}
        {reports && reports.length === 0 && (
          <EmptyState
            icon="◇"
            title={t('interviewGuide.noReports')}
            description={t('interviewGuide.noReportsDesc', { defaultValue: 'Interview guides are generated from a candidate’s completed assessment. None are ready yet.' })}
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
                    <Link key={r.session_id} to={`/interview-guide/${r.session_id}`} className="glass-card p-4 hover-float block">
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
      <PageHeader title={t('interviewGuide.titleFor', { subject })} subtitle={t('interviewGuide.subtitle')} glowColor="amber" />

      <div className="flex items-center gap-3">
        <Button onClick={downloadText} variant="outline" size="sm">{t('interviewGuide.actions.downloadTxt')}</Button>
        <Link to={`/reports/${sessionId}/admin`} className="text-xs text-amber-400 hover:text-amber-300 tracking-wider uppercase font-mono">
          {t('interviewGuide.actions.backToReport')}
        </Link>
      </div>

      {error && <p className="text-xs text-rose-400">{error}</p>}
      {!report && !error && <p className="text-sm text-[var(--text-faint)]">{t('interviewGuide.loadingReport')}</p>}

      {report && visibleDims.length === 0 && (
        <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-6 text-sm text-[var(--text-faint)]">{t('interviewGuide.noVisibleDims')}</CardContent></Card>
      )}

      {report && visibleDims.length > 0 && (
        <>
          <section>
            <h2 className="text-sm text-emerald-400 uppercase tracking-[0.2em] mb-4 font-mono">{t('interviewGuide.validate.heading')}</h2>
            <p className="text-xs text-[var(--text-secondary)] mb-4 leading-relaxed">{t('interviewGuide.validate.blurb')}</p>
            <div className="space-y-3">
              {validations.map(d => (
                <Card key={d.dimension_id} className="bg-transparent border-emerald-400/20">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="border-emerald-400/40 text-emerald-400 font-mono text-[10px]">{d.dimension_id}</Badge>
                      <span className="text-sm text-[var(--text-primary)] flex-1">{dimLabel(d.dimension_id)}</span>
                      <span className="text-lg font-mono text-emerald-400">{Math.round(scoreValue(d))}</span>
                    </div>
                    <p className="text-sm text-[var(--text-primary)] leading-relaxed italic">“{QUESTION_BANK[d.dimension_id] || t('interviewGuide.questionFallback')}”</p>
                    <p className="text-xs text-[var(--text-faint)] leading-relaxed">
                      <strong className="text-[var(--text-secondary)]">{t('interviewGuide.validate.lookForLabel')}</strong> {t('interviewGuide.validate.lookFor')}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-sm text-rose-400 uppercase tracking-[0.2em] mb-4 font-mono">{t('interviewGuide.probe.heading')}</h2>
            <p className="text-xs text-[var(--text-secondary)] mb-4 leading-relaxed">{t('interviewGuide.probe.blurb')}</p>
            <div className="space-y-3">
              {probes.map(d => (
                <Card key={d.dimension_id} className="bg-transparent border-rose-400/20">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="border-rose-400/40 text-rose-400 font-mono text-[10px]">{d.dimension_id}</Badge>
                      <span className="text-sm text-[var(--text-primary)] flex-1">{dimLabel(d.dimension_id)}</span>
                      <span className="text-lg font-mono text-rose-400">{Math.round(scoreValue(d))}</span>
                    </div>
                    <p className="text-sm text-[var(--text-primary)] leading-relaxed italic">“{QUESTION_BANK[d.dimension_id] || t('interviewGuide.questionFallback')}”</p>
                    <p className="text-xs text-[var(--text-faint)] leading-relaxed">
                      <strong className="text-[var(--text-secondary)]">{t('interviewGuide.probe.watchForLabel')}</strong> {t('interviewGuide.probe.watchFor')}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
