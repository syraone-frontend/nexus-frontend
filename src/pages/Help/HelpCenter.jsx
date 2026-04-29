// Help Center — searchable glossary of dimensions + scoring concepts
import { useMemo, useState } from 'react';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

const DIMENSION_GLOSSARY = {
  'D1 — Character & Work Style': [
    ['Conscientious Execution', 'D1-CE', 'Thorough follow-through on tasks and commitments. Predicts reliability under steady workload and rule-following in structured environments.'],
    ['Exploratory Openness',    'D1-EO', 'Curiosity toward new ideas, methods, and perspectives. Predicts adaptability and willingness to challenge inherited practice.'],
    ['Emotional Steadiness',    'D1-ES', 'Consistency of emotional response under pressure. Predicts composure during ambiguity, escalations, and conflict.'],
    ['Integrity Orientation',   'D1-IN', 'Adherence to ethical principles and honest conduct. Foundational signal for trust-critical roles.'],
    ['Interpersonal Orientation','D1-IO','Warmth and attentiveness to others in work relationships. Drives collaborative tone.'],
    ['Social Assertiveness',    'D1-SA', 'Confidence expressing views and taking initiative interpersonally. Predicts visibility in group settings.'],
  ],
  'D2 — Thinking & Problem Solving': [
    ['Abstract Reasoning',         'D2-AR',  'Pattern recognition + logical problem-solving. Cornerstone cognitive measure.'],
    ['Decision Complexity',        'D2-DC',  'Handling multi-factor, ambiguous decisions where no clear right answer exists.'],
    ['Learning Agility',           'D2-LA',  'Speed and effectiveness of acquiring new skills. Predicts ramp-up in unfamiliar territory.'],
    ['Numerical Reasoning',        'D2-NR',  'Comfort and skill with quantitative information.'],
    ['Strategic Systems Thinking', 'D2-SST', 'Seeing connections across complex, systemic situations. Predicts strategic-level contribution.'],
    ['Verbal Reasoning',           'D2-VR',  'Comprehension and nuanced use of language.'],
  ],
  'D3 — Drivers & Motivation': [
    ['Achievement Drive', 'D3-AD',  'Internal push toward goal attainment and excellence.'],
    ['Affiliation Drive', 'D3-AF',  'Need for close, supportive work relationships.'],
    ['Autonomy Drive',    'D3-AUD', 'Preference for independent control over one’s work.'],
    ['Influence Drive',   'D3-ID',  'Motivation to shape outcomes and affect others.'],
    ['Learning Drive',    'D3-LD',  'Intrinsic motivation to acquire new knowledge.'],
    ['Purpose Drive',     'D3-PU',  'Sense of meaning and direction in professional work.'],
    ['Reward Orientation','D3-RO',  'Importance of external recognition and tangible rewards.'],
    ['Security Drive',    'D3-SD',  'Preference for stability and predictability.'],
  ],
  'D4 — Emotional Intelligence': [
    ['Resilience Capacity',     'D4-RC', 'Recovery from setbacks and adverse events.'],
    ['Relationship Management', 'D4-RM', 'Skill in navigating and sustaining work relationships.'],
    ['Self-Awareness',          'D4-SA', 'Accurate insight into one’s own emotions and patterns.'],
    ['Social Awareness',        'D4-SO', 'Reading others’ emotions and interpersonal dynamics.'],
    ['Self-Regulation',         'D4-SR', 'Managing impulses and emotional responses deliberately.'],
    ['Team Collaboration Style','D4-TC', 'Effectiveness and comfort in collaborative work.'],
  ],
  'D5 — Workplace Effectiveness': [
    ['Adaptability',                'D5-AD',  'Adjusting behaviour to changing situations and demands.'],
    ['Culture Contribution',        'D5-CC',  'Active shaping of team and organisational culture.'],
    ['Communication & Influence',   'D5-CI',  'Clarity of expression and ability to persuade others.'],
    ['Execution Discipline',        'D5-ED',  'Self-regulation and rigour under competing demands.'],
    ['Judgment & Decision Quality', 'D5-JDQ', 'Soundness of choices under uncertainty and constraints.'],
    ['Leadership Expression',       'D5-LE',  'Direction-setting and motivating others toward shared goals.'],
    ['Team Contribution',           'D5-TC',  'Adding value to team outcomes beyond individual tasks.'],
    ['Work Style',                  'D5-WS',  'Characteristic approach to organising and executing work.'],
  ],
  'D6 — Contextual Alignment & Decision Influence': [
    ['Contextual Alignment Index (CAI)',         'D6-CAI',  'Overall match between the person profile and the role context.'],
    ['Decision Influence Index (DII)',           'D6-DII',  'How the profile is likely to shape decision behaviour in this context.'],
    ['Ambiguity Fit Index (AFI)',                'D6-AFI',  'Fit for uncertain, shifting, or weakly structured environments.'],
    ['Execution-Context Fit Index (ECFI)',       'D6-ECFI', 'Fit for structured delivery, compliance, and disciplined execution.'],
    ['Stakeholder-Influence Index (SII)',        'D6-SII',  'Likely judgment pattern under social pressure and stakeholder complexity.'],
    ['Decision Discipline Index (DDI)',          'D6-DDI',  'Expected consistency, evidence use, and control in decisions.'],
    ['Pressure Distortion Risk Index (PDRI)',    'D6-PDRI', 'Risk that stress, urgency, or emotional load will distort judgment. Higher is worse.'],
    ['Ethical Constraint Stability Index (ECSI)','D6-ECSI', 'Likelihood of maintaining boundaries and integrity under pressure.'],
  ],
};

const SCORING_CONCEPTS = [
  ['Standardized Score', 'Every dimension is reported on a 0–100 scale, where 50 is the population midpoint. The scale is built so that scores in the same band are roughly comparable across dimensions, even though they were measured by different instruments under the hood.'],
  ['Confidence Band',    'How precisely we measured this dimension on this candidate. HIGH means the measurement is well-anchored by enough items; MODERATE / LOW means we have signal but less precision; UNACCEPTABLE means the measurement is not trustworthy and the dimension is suppressed.'],
  ['Strong / Moderate / Developing', 'A score ≥ 65 lands in the strong band, 40–64 in moderate, and < 40 in developing. These are reporting bands, not pass/fail gates.'],
  ['Composite Score',    'The mean of all visible dimension scores. It is a quick summary of overall profile elevation, not a single competency.'],
  ['Φ(θ)·100 Standardization', 'For dimensions scored via item-response theory, the latent ability θ is converted to a 0–100 scale using the standard normal CDF (Φ). This makes IRT and CTT scores live on the same axis.'],
  ['GGUM (Generalized Graded Unfolding Model)', 'An ideal-point IRT model used for personality / preference dimensions where extreme responses on either side carry information. We use it because Likert items often violate the monotonic assumption that 2PL/3PL IRT requires.'],
  ['2PL IRT', 'A two-parameter logistic IRT model (item difficulty + discrimination) used for cognitive items where each item has a clear right answer.'],
  ['Blueprint Quality (BQ)', 'A score 0–1 measuring how well a role blueprint is constructed: evidence quality, content coverage, sample size, weighting consistency, and reviewer agreement. Selection-grade decisions require BQ above the gate threshold.'],
  ['Role-Fit Score',     'Weighted similarity between a candidate’s standardized dimension scores and a blueprint’s target profile. Reported alongside a confidence band and gate status.'],
  ['Visibility Gate',    'A dimension may be HIDDEN, VISIBLE_WITH_CAUTION, DOWNGRADED, or VISIBLE depending on its measurement quality and policy. Hidden dimensions are not displayed in any user-facing report.'],
  ['Audit Circuit Breaker', 'If the audit log fails to write, the API returns 503 across the board until /health is hit successfully — protecting against unobservable mutations.'],
];

function highlight(text, query) {
  if (!query) return text;
  const q = query.toLowerCase();
  const i = text.toLowerCase().indexOf(q);
  if (i === -1) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark style={{ background: 'rgba(245, 158, 11, 0.25)', color: 'var(--text-primary)' }}>{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  );
}

export default function HelpCenter() {
  const [q, setQ] = useState('');

  const filteredDims = useMemo(() => {
    if (!q) return DIMENSION_GLOSSARY;
    const out = {};
    const ql = q.toLowerCase();
    for (const [domain, items] of Object.entries(DIMENSION_GLOSSARY)) {
      const matches = items.filter(([n, c, d]) =>
        n.toLowerCase().includes(ql) || c.toLowerCase().includes(ql) || d.toLowerCase().includes(ql)
      );
      if (matches.length) out[domain] = matches;
    }
    return out;
  }, [q]);

  const filteredConcepts = useMemo(() => {
    if (!q) return SCORING_CONCEPTS;
    const ql = q.toLowerCase();
    return SCORING_CONCEPTS.filter(([n, d]) => n.toLowerCase().includes(ql) || d.toLowerCase().includes(ql));
  }, [q]);

  const totalDimMatches = Object.values(filteredDims).reduce((a, x) => a + x.length, 0);
  const totalConceptMatches = filteredConcepts.length;
  // Total counts derived from the glossary so they stay in sync with the data.
  const totalDims = Object.values(DIMENSION_GLOSSARY).reduce((a, x) => a + x.length, 0);
  const totalConcepts = SCORING_CONCEPTS.length;

  return (
    <div className="space-y-8 max-w-5xl">
      <PageHeader
        title="Help Center"
        subtitle="Plain-English glossary of every dimension and scoring concept used in the Nexus platform."
        glowColor="amber"
      />

      <div className="glass-card p-5">
        <Input
          type="search"
          placeholder={`Search ${totalDims} dimensions + ${totalConcepts} scoring concepts…`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="bg-transparent border-white/[0.08] text-base"
        />
        {q && (
          <p className="text-xs text-[var(--text-faint)] mt-3">
            {totalDimMatches} dimension{totalDimMatches === 1 ? '' : 's'} · {totalConceptMatches} concept{totalConceptMatches === 1 ? '' : 's'} match "{q}"
          </p>
        )}
      </div>

      <section>
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">Scoring Concepts</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredConcepts.map(([name, desc]) => (
            <Card key={name} className="bg-transparent border-white/[0.08]">
              <CardContent className="p-5 space-y-2">
                <div className="text-sm font-medium text-[var(--text-primary)]">{highlight(name, q)}</div>
                <div className="text-xs text-[var(--text-secondary)] leading-relaxed">{highlight(desc, q)}</div>
              </CardContent>
            </Card>
          ))}
          {filteredConcepts.length === 0 && (
            <p className="col-span-full text-xs text-[var(--text-faint)]">No matching concepts.</p>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">Dimensions</h2>
        <div className="space-y-6">
          {Object.entries(filteredDims).map(([domain, items]) => (
            <div key={domain}>
              <h3 className="text-xs text-amber-400 uppercase tracking-[0.18em] mb-3 font-mono">{domain}</h3>
              <div className="space-y-2">
                {items.map(([name, code, desc]) => (
                  <div key={code} className="glass-card p-4 flex items-start gap-4">
                    <Badge variant="outline" className="border-white/10 font-mono text-[10px] tracking-wider mt-0.5 shrink-0">{code}</Badge>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-[var(--text-primary)]">{highlight(name, q)}</div>
                      <div className="text-xs text-[var(--text-secondary)] leading-relaxed mt-1">{highlight(desc, q)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {Object.keys(filteredDims).length === 0 && (
            <p className="text-xs text-[var(--text-faint)]">No matching dimensions.</p>
          )}
        </div>
      </section>
    </div>
  );
}
