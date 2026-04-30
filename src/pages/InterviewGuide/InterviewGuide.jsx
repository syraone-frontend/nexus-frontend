// Interview Guide Generator — auto-build behavioral questions per candidate
// Given a session's scored report, pick questions that (a) probe the candidate's
// weakest dimensions to uncover risk and (b) validate their strongest ones
// with live evidence. Each question maps to a dimension + intent + rubric.
import { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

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

const DIM_NAME = {
  'D1-CE': 'Conscientious Execution', 'D1-EO': 'Exploratory Openness', 'D1-ES': 'Emotional Steadiness',
  'D1-IN': 'Integrity Orientation', 'D1-IO': 'Interpersonal Orientation', 'D1-SA': 'Social Assertiveness',
  'D2-AR': 'Abstract Reasoning', 'D2-DC': 'Decision Complexity', 'D2-LA': 'Learning Agility',
  'D2-NR': 'Numerical Reasoning', 'D2-SST': 'Strategic Systems Thinking', 'D2-VR': 'Verbal Reasoning',
  'D3-AD': 'Achievement Drive', 'D3-AF': 'Affiliation Drive', 'D3-AUD': 'Autonomy Drive',
  'D3-ID': 'Influence Drive', 'D3-LD': 'Learning Drive', 'D3-PU': 'Purpose Drive',
  'D3-RO': 'Reward Orientation', 'D3-SD': 'Security Drive',
  'D4-RC': 'Resilience Capacity', 'D4-RM': 'Relationship Management', 'D4-SA': 'Self-Awareness',
  'D4-SO': 'Social Awareness', 'D4-SR': 'Self-Regulation', 'D4-TC': 'Team Collaboration',
  'D5-AD': 'Adaptability', 'D5-CC': 'Culture Contribution', 'D5-CI': 'Communication & Influence',
  'D5-ED': 'Execution Discipline', 'D5-JDQ': 'Judgment & Decision Quality',
  'D5-LE': 'Leadership Expression', 'D5-TC': 'Team Contribution', 'D5-WS': 'Work Style',
};

function bandFor(s) {
  if (s >= 65) return 'strong';
  if (s >= 40) return 'moderate';
  return 'developing';
}

export default function InterviewGuide() {
  const { t } = useTranslation('reports');
  // TODO(i18n): Question bank entries, rubrics, and inline guide controls remain in English.
  const { sessionId } = useParams();
  const [report, setReport] = useState(null);
  const [reports, setReports] = useState(null);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState(sessionId || '');

  useEffect(() => {
    if (!sessionId) {
      api.get('/reports').then(r => setReports(Array.isArray(r.data) ? r.data : (r.data?.reports || []))).catch(() => {});
      return;
    }
    api.get(`/reports/${sessionId}/admin`).then(r => setReport(r.data)).catch(e => setError(e.response?.data?.detail || 'Could not load report.'));
  }, [sessionId]);

  const visibleDims = useMemo(() => {
    if (!report) return [];
    const dims = report.layer_b?.dimensions || [];
    return dims.filter(d => d.output_state !== 'HIDDEN' && d.standardized_score != null);
  }, [report]);

  const probes = useMemo(() => {
    if (!visibleDims.length) return [];
    return [...visibleDims].sort((a, b) => a.standardized_score - b.standardized_score).slice(0, 3);
  }, [visibleDims]);

  const validations = useMemo(() => {
    if (!visibleDims.length) return [];
    return [...visibleDims].sort((a, b) => b.standardized_score - a.standardized_score).slice(0, 3);
  }, [visibleDims]);

  const subject = report?.layer_a?.subject_name || report?.subject_name || 'Candidate';

  function downloadText() {
    const lines = [`Interview Guide — ${subject}`, `Session: ${sessionId}`, `Generated: ${new Date().toISOString()}`, '', '══ VALIDATE STRENGTHS ══', ''];
    for (const d of validations) {
      lines.push(`◆ ${DIM_NAME[d.dimension_id] || d.dimension_id} — score ${Math.round(d.standardized_score)} (${bandFor(d.standardized_score)})`);
      lines.push(`  Q: ${QUESTION_BANK[d.dimension_id] || 'Custom probe needed for ' + d.dimension_id}`);
      lines.push(`  Rubric: Look for concrete behaviour, specific timeframe, measurable outcome, self-aware reflection.`);
      lines.push('');
    }
    lines.push('══ PROBE DEVELOPMENT AREAS ══', '');
    for (const d of probes) {
      lines.push(`◆ ${DIM_NAME[d.dimension_id] || d.dimension_id} — score ${Math.round(d.standardized_score)} (${bandFor(d.standardized_score)})`);
      lines.push(`  Q: ${QUESTION_BANK[d.dimension_id] || 'Custom probe needed for ' + d.dimension_id}`);
      lines.push(`  Watch for: rationalisation, blame externalisation, absence of concrete example.`);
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
        {reports === null && <p className="text-sm text-[var(--text-faint)]">Loading reports…</p>}
        {reports && reports.length === 0 && <p className="text-sm text-[var(--text-faint)]">No reports yet — complete an assessment first.</p>}
        {reports && reports.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {reports.slice(0, 40).map(r => (
              <Link key={r.session_id} to={`/interview-guide/${r.session_id}`} className="glass-card p-4 hover-float block">
                <div className="text-sm text-[var(--text-primary)]">{r.subject_name || '—'}</div>
                <div className="text-[10px] text-[var(--text-faint)] font-mono tracking-wider uppercase mt-1">
                  {(r.use_case || '').replace(/_/g, ' ')} · {r.session_id.slice(0, 8)}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader title={t('interviewGuide.titleFor', { subject })} subtitle={t('interviewGuide.subtitle')} glowColor="amber" />

      <div className="flex items-center gap-3">
        <Button onClick={downloadText} variant="outline" size="sm">↓ Download as .txt</Button>
        <Link to={`/reports/${sessionId}/admin`} className="text-xs text-amber-400 hover:text-amber-300 tracking-wider uppercase font-mono">
          ← Back to report
        </Link>
      </div>

      {error && <p className="text-xs text-rose-400">{error}</p>}
      {!report && !error && <p className="text-sm text-[var(--text-faint)]">Loading report…</p>}

      {report && visibleDims.length === 0 && (
        <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-6 text-sm text-[var(--text-faint)]">No visible dimensions — can’t build a guide.</CardContent></Card>
      )}

      {report && visibleDims.length > 0 && (
        <>
          <section>
            <h2 className="text-sm text-emerald-400 uppercase tracking-[0.2em] mb-4 font-mono">◆ Validate Strengths</h2>
            <p className="text-xs text-[var(--text-secondary)] mb-4 leading-relaxed">High-scoring dimensions. Ask for evidence. Listen for concrete behaviour, specific timeframe, measurable outcome, and self-aware reflection.</p>
            <div className="space-y-3">
              {validations.map(d => (
                <Card key={d.dimension_id} className="bg-transparent border-emerald-400/20">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="border-emerald-400/40 text-emerald-400 font-mono text-[10px]">{d.dimension_id}</Badge>
                      <span className="text-sm text-[var(--text-primary)] flex-1">{DIM_NAME[d.dimension_id] || d.dimension_id}</span>
                      <span className="text-lg font-mono text-emerald-400">{Math.round(d.standardized_score)}</span>
                    </div>
                    <p className="text-sm text-[var(--text-primary)] leading-relaxed italic">“{QUESTION_BANK[d.dimension_id] || 'Custom probe needed.'}”</p>
                    <p className="text-xs text-[var(--text-faint)] leading-relaxed">
                      <strong className="text-[var(--text-secondary)]">Look for:</strong> named people, dates, numbers, specific actions they personally took, and what they learned from it.
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-sm text-rose-400 uppercase tracking-[0.2em] mb-4 font-mono">⨯ Probe Development Areas</h2>
            <p className="text-xs text-[var(--text-secondary)] mb-4 leading-relaxed">Lowest-scoring dimensions. Probe for risk. Watch for rationalisation, blame externalisation, or the absence of a concrete example.</p>
            <div className="space-y-3">
              {probes.map(d => (
                <Card key={d.dimension_id} className="bg-transparent border-rose-400/20">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="border-rose-400/40 text-rose-400 font-mono text-[10px]">{d.dimension_id}</Badge>
                      <span className="text-sm text-[var(--text-primary)] flex-1">{DIM_NAME[d.dimension_id] || d.dimension_id}</span>
                      <span className="text-lg font-mono text-rose-400">{Math.round(d.standardized_score)}</span>
                    </div>
                    <p className="text-sm text-[var(--text-primary)] leading-relaxed italic">“{QUESTION_BANK[d.dimension_id] || 'Custom probe needed.'}”</p>
                    <p className="text-xs text-[var(--text-faint)] leading-relaxed">
                      <strong className="text-[var(--text-secondary)]">Watch for:</strong> abstract generalities, shifting blame, no clear sense of what they personally did differently as a result.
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
