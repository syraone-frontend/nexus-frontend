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

const DIM_CODES = [
  'D1-CE','D1-EO','D1-ES','D1-IN','D1-IO','D1-SA',
  'D2-AR','D2-DC','D2-LA','D2-NR','D2-SST','D2-VR',
  'D3-AD','D3-AF','D3-AUD','D3-ID','D3-LD','D3-PU','D3-RO','D3-SD',
  'D4-RC','D4-RM','D4-SA','D4-SO','D4-SR','D4-TC',
  'D5-AD','D5-CC','D5-CI','D5-ED','D5-JDQ','D5-LE','D5-TC','D5-WS',
];

// Convert "D1-CE" -> "d1Ce" for glossary lookup.
function dimToGlossaryKey(code) {
  if (!code || typeof code !== 'string') return code;
  const [domain, suffix] = code.split('-');
  if (!suffix) return code;
  return `${domain.toLowerCase()}${suffix.charAt(0).toUpperCase()}${suffix.slice(1).toLowerCase()}`;
}

function bandFor(p) {
  if (p >= 75) return ['strong', 'text-emerald-400', 'bg-emerald-400/15 border-emerald-400/40'];
  if (p >= 40) return ['moderate', 'text-amber-400', 'bg-amber-400/15 border-amber-400/40'];
  return ['developing', 'text-rose-400', 'bg-rose-400/15 border-rose-400/40'];
}

export default function NormsViewer() {
  const { t } = useTranslation('reports');
  const dimLabel = (code) => t(`glossary:dimension.name.${dimToGlossaryKey(code)}`, { defaultValue: code });
  const [score, setScore] = useState(70);
  const [dimFilter, setDimFilter] = useState('');

  const filteredDims = useMemo(() => {
    const list = DIM_CODES.map(code => [code, dimLabel(code)]);
    if (!dimFilter) return list;
    const q = dimFilter.toLowerCase();
    return list.filter(([code, name]) => code.toLowerCase().includes(q) || (name || '').toLowerCase().includes(q));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dimFilter, t]);

  const lookupPct = percentileForScore(score);
  const [bandKey, bandColor, bandPill] = bandFor(lookupPct);
  const bandLabel = t(`norms.bands.${bandKey}`);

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
          <strong className="text-amber-400">{t('norms.provisional.label')}</strong> {t('norms.provisional.body')}
        </div>
      </div>

      {/* Score → percentile lookup */}
      <Card className="bg-transparent border-white/[0.08]">
        <CardHeader className="border-b border-white/[0.08]">
          <CardTitle className="text-base flex items-center gap-2">
            <span className="text-amber-400">◆</span>
            {t('norms.lookup.title')}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div>
              <label className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-3 block">{t('norms.lookup.scoreLabel')}</label>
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
              <div className="text-xs text-[var(--text-faint)] uppercase tracking-widest">{t('norms.lookup.resultLabel')}</div>
              <div className="flex items-baseline gap-3">
                <span className={`text-5xl font-mono font-light ${bandColor}`}>{lookupPct}</span>
                <span className="text-xs text-[var(--text-faint)] tracking-wider">{t('norms.lookup.percentileSuffix')}</span>
              </div>
              <div className={`inline-block text-[10px] tracking-[0.2em] font-mono px-2.5 py-1 rounded-full border ${bandPill}`}>
                {bandLabel}
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed pt-2">
                {t('norms.lookup.describeBefore')} <strong className="text-[var(--text-primary)]">{score}</strong> {t('norms.lookup.describeAfter')} <strong className="text-[var(--text-primary)]">{lookupPct}%</strong>.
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
            {t('norms.table.title')}
          </CardTitle>
          <Input
            type="search"
            placeholder={t('norms.table.filterPlaceholder')}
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
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider">{t('norms.table.dimension')}</th>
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
        {t('norms.footer')}
      </p>
    </div>
  );
}
