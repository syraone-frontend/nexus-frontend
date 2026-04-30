// Norms & Benchmarks Viewer — percentile lookup per dimension
// V1: hardcoded normative reference (placeholder population). Real norms
// will be backed by API once we have calibration data > 200 sessions per dim.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

const PERCENTILES = [10, 25, 40, 50, 60, 75, 90, 95];

// Placeholder norm distribution: pretend each dimension has the standard
// 0-100 score with population mean 50, sd 15. Real norms vary per dim.
function pretendCdf(score) {
  // Standard normal CDF approximation (Abramowitz)
  const z = (score - 50) / 15;
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  let p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  if (z > 0) p = 1 - p;
  return Math.max(0, Math.min(1, p));
}

function percentileForScore(score) {
  return Math.round(pretendCdf(score) * 100);
}

const DIM_LIST = [
  ['D1-CE',  'Conscientious Execution'],   ['D1-EO', 'Exploratory Openness'],
  ['D1-ES',  'Emotional Steadiness'],      ['D1-IN', 'Integrity Orientation'],
  ['D1-IO',  'Interpersonal Orientation'], ['D1-SA', 'Social Assertiveness'],
  ['D2-AR',  'Abstract Reasoning'],        ['D2-DC', 'Decision Complexity'],
  ['D2-LA',  'Learning Agility'],          ['D2-NR', 'Numerical Reasoning'],
  ['D2-SST', 'Strategic Systems Thinking'],['D2-VR', 'Verbal Reasoning'],
  ['D3-AD',  'Achievement Drive'],         ['D3-AF', 'Affiliation Drive'],
  ['D3-AUD', 'Autonomy Drive'],            ['D3-ID', 'Influence Drive'],
  ['D3-LD',  'Learning Drive'],            ['D3-PU', 'Purpose Drive'],
  ['D3-RO',  'Reward Orientation'],        ['D3-SD', 'Security Drive'],
  ['D4-RC',  'Resilience Capacity'],       ['D4-RM', 'Relationship Management'],
  ['D4-SA',  'Self-Awareness'],            ['D4-SO', 'Social Awareness'],
  ['D4-SR',  'Self-Regulation'],           ['D4-TC', 'Team Collaboration Style'],
  ['D5-AD',  'Adaptability'],              ['D5-CC', 'Culture Contribution'],
  ['D5-CI',  'Communication & Influence'], ['D5-ED', 'Execution Discipline'],
  ['D5-JDQ', 'Judgment & Decision Quality'],['D5-LE','Leadership Expression'],
  ['D5-TC',  'Team Contribution'],         ['D5-WS', 'Work Style'],
];

function bandFor(p) {
  if (p >= 75) return ['STRONG', 'text-emerald-400', 'bg-emerald-400/15 border-emerald-400/40'];
  if (p >= 40) return ['MODERATE', 'text-amber-400', 'bg-amber-400/15 border-amber-400/40'];
  return ['DEVELOPING', 'text-rose-400', 'bg-rose-400/15 border-rose-400/40'];
}

export default function NormsViewer() {
  const { t } = useTranslation('reports');
  // TODO(i18n): Percentile labels, dimension list, and lookup form remain in English.
  const [score, setScore] = useState(70);
  const [dimFilter, setDimFilter] = useState('');

  const filteredDims = useMemo(() => {
    if (!dimFilter) return DIM_LIST;
    const q = dimFilter.toLowerCase();
    return DIM_LIST.filter(([code, name]) => code.toLowerCase().includes(q) || name.toLowerCase().includes(q));
  }, [dimFilter]);

  const lookupPct = percentileForScore(score);
  const [bandLabel, bandColor, bandPill] = bandFor(lookupPct);

  return (
    <div className="space-y-8 max-w-6xl">
      <PageHeader
        title={t('norms.title')}
        subtitle={t('norms.subtitle')}
        glowColor="amber"
      />

      <div className="bg-amber-400/[0.05] border border-amber-400/20 rounded-lg p-4 flex items-start gap-3">
        <span className="text-amber-400 text-lg">⚠</span>
        <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
          <strong className="text-amber-400">Provisional norms.</strong> The percentile tables on this page use a synthetic reference distribution (μ = 50, σ = 15 on the 0–100 scale). Replace with calibrated norms by dimension as soon as a real candidate sample is available — the API contract is designed to swap in per-dimension parameter tables without UI changes.
        </div>
      </div>

      {/* Score → percentile lookup */}
      <Card className="bg-transparent border-white/[0.08]">
        <CardHeader className="border-b border-white/[0.08]">
          <CardTitle className="text-base flex items-center gap-2">
            <span className="text-amber-400">◆</span>
            Score → Percentile
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div>
              <label className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-3 block">Standardized score (0–100)</label>
              <div className="flex items-center gap-4">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={score}
                  onChange={(e) => setScore(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                  className="bg-transparent border-white/[0.08] text-2xl font-mono w-24 h-14 text-center"
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={score}
                  onChange={(e) => setScore(Number(e.target.value))}
                  className="flex-1 accent-amber-400"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-xs text-[var(--text-faint)] uppercase tracking-widest">Result</div>
              <div className="flex items-baseline gap-3">
                <span className={`text-5xl font-mono font-light ${bandColor}`}>{lookupPct}</span>
                <span className="text-xs text-[var(--text-faint)] tracking-wider">th percentile</span>
              </div>
              <div className={`inline-block text-[10px] tracking-[0.2em] font-mono px-2.5 py-1 rounded-full border ${bandPill}`}>
                {bandLabel}
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed pt-2">
                A score of <strong className="text-[var(--text-primary)]">{score}</strong> is higher than approximately <strong className="text-[var(--text-primary)]">{lookupPct}%</strong> of the reference population.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Per-dimension percentile cuts */}
      <Card className="bg-transparent border-white/[0.08]">
        <CardHeader className="border-b border-white/[0.08] space-y-3">
          <CardTitle className="text-base flex items-center gap-2">
            <span className="text-amber-400">◆</span>
            Per-Dimension Percentile Cuts
          </CardTitle>
          <Input
            type="search"
            placeholder="Filter dimensions…"
            value={dimFilter}
            onChange={(e) => setDimFilter(e.target.value)}
            className="bg-transparent border-white/[0.08] max-w-sm"
          />
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider">Dimension</th>
                  {PERCENTILES.map(p => (
                    <th key={p} className="text-right px-3 py-3 text-[var(--text-faint)]">P{p}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredDims.map(([code, name]) => (
                  <tr key={code} className="border-b border-white/[0.04] hover:bg-white/[0.015]">
                    <td className="px-4 py-3">
                      <div className="flex items-baseline gap-3">
                        <span className="text-[var(--text-faint)] text-[10px] w-12 shrink-0">{code}</span>
                        <span className="text-[var(--text-primary)] font-sans">{name}</span>
                      </div>
                    </td>
                    {PERCENTILES.map(p => {
                      // inverse normal at percentile p with mu=50 sd=15 (rough)
                      // approximate via z-scores from a small lookup
                      const z = { 10:-1.28, 25:-0.67, 40:-0.25, 50:0, 60:0.25, 75:0.67, 90:1.28, 95:1.65 }[p];
                      const v = Math.round(50 + 15 * z);
                      return <td key={p} className="text-right px-3 py-3 text-[var(--text-secondary)] tabular-nums">{v}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <p className="text-[10px] text-[var(--text-faint)] tracking-wider font-mono uppercase">
        Reference distribution: standard normal mu=50 sd=15 · same for every dimension in v1
      </p>
    </div>
  );
}
