// Cohort Analytics — aggregate view across N candidates
// Pulls all reports, lets user filter by use_case + date, and shows
// distribution per dimension, top strengths/gaps, and team composition.
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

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

export default function CohortAnalytics() {
  const { t } = useTranslation('reports');
  // TODO(i18n): Filters, charts, dimension labels, and rankings remain in English.
  const [reports, setReports] = useState(null);
  const [details, setDetails] = useState({}); // session_id -> full report
  const [error, setError] = useState('');
  const [useCaseFilter, setUseCaseFilter] = useState('');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    api.get('/reports').then(async (r) => {
      const list = Array.isArray(r.data) ? r.data : (r.data?.reports || []);
      setReports(list);
      const d = {};
      let done = 0;
      for (const item of list.slice(0, 50)) {
        try {
          const rep = await api.get(`/reports/${item.session_id}/admin`);
          d[item.session_id] = rep.data;
        } catch { /* skip */ }
        done++;
        setProgress(Math.round((done / Math.min(50, list.length)) * 100));
      }
      setDetails(d);
    }).catch((e) => setError(e.response?.data?.detail || 'Could not load reports.'));
  }, []);

  const useCases = useMemo(() => {
    if (!reports) return [];
    return [...new Set(reports.map(r => r.use_case).filter(Boolean))];
  }, [reports]);

  const filteredIds = useMemo(() => {
    if (!reports) return [];
    return reports.filter(r => !useCaseFilter || r.use_case === useCaseFilter).map(r => r.session_id);
  }, [reports, useCaseFilter]);

  // Aggregate per-dimension across cohort
  const dimAgg = useMemo(() => {
    const acc = {}; // dimId -> { scores: [], n_strong, n_mod, n_dev }
    for (const sid of filteredIds) {
      const dims = details[sid]?.layer_b?.dimensions || [];
      for (const d of dims) {
        if (d.output_state === 'HIDDEN' || d.standardized_score == null) continue;
        if (!acc[d.dimension_id]) acc[d.dimension_id] = { scores: [], n_strong: 0, n_mod: 0, n_dev: 0 };
        acc[d.dimension_id].scores.push(d.standardized_score);
        if (d.standardized_score >= 65) acc[d.dimension_id].n_strong++;
        else if (d.standardized_score >= 40) acc[d.dimension_id].n_mod++;
        else acc[d.dimension_id].n_dev++;
      }
    }
    // compute mean + spread
    return Object.fromEntries(
      Object.entries(acc).map(([id, v]) => [id, {
        ...v,
        mean: v.scores.reduce((a, x) => a + x, 0) / v.scores.length,
        min: Math.min(...v.scores),
        max: Math.max(...v.scores),
        n: v.scores.length,
      }])
    );
  }, [filteredIds, details]);

  const dimEntries = Object.entries(dimAgg).sort((a, b) => b[1].mean - a[1].mean);
  const topStrengths = dimEntries.slice(0, 5);
  const topGaps = [...dimEntries].sort((a, b) => a[1].mean - b[1].mean).slice(0, 5);

  // Composite distribution
  const composites = useMemo(() => {
    const out = [];
    for (const sid of filteredIds) {
      const dims = (details[sid]?.layer_b?.dimensions || []).filter(d => d.output_state !== 'HIDDEN' && d.standardized_score != null);
      if (!dims.length) continue;
      out.push({
        sid,
        composite: dims.reduce((a, d) => a + d.standardized_score, 0) / dims.length,
        name: details[sid]?.layer_a?.subject_name || sid.slice(0, 8),
      });
    }
    return out.sort((a, b) => b.composite - a.composite);
  }, [filteredIds, details]);

  const cohortMean = composites.length ? Math.round(composites.reduce((a, c) => a + c.composite, 0) / composites.length) : null;

  return (
    <div className="space-y-8 max-w-6xl">
      <PageHeader
        title={t('cohort.title')}
        subtitle={t('cohort.subtitle')}
        glowColor="amber"
      />

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {reports === null && <p className="text-sm text-[var(--text-faint)]">Loading reports…</p>}
      {reports && progress < 100 && progress > 0 && (
        <div className="text-xs text-[var(--text-faint)] flex items-center gap-3">
          <span>Hydrating cohort data…</span>
          <div className="flex-1 h-1 bg-white/5 rounded overflow-hidden max-w-xs">
            <div className="h-full bg-amber-400 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <span className="font-mono">{progress}%</span>
        </div>
      )}

      {reports && (
        <>
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={() => setUseCaseFilter('')} className={`text-[10px] px-3 py-1.5 rounded-full border tracking-widest font-mono ${useCaseFilter === '' ? 'bg-amber-400/15 border-amber-400/40 text-amber-400' : 'border-white/10 text-[var(--text-faint)] hover:text-[var(--text-secondary)]'}`}>
              All ({reports.length})
            </button>
            {useCases.map(uc => {
              const n = reports.filter(r => r.use_case === uc).length;
              return (
                <button key={uc} onClick={() => setUseCaseFilter(uc)} className={`text-[10px] px-3 py-1.5 rounded-full border tracking-widest font-mono ${useCaseFilter === uc ? 'bg-amber-400/15 border-amber-400/40 text-amber-400' : 'border-white/10 text-[var(--text-faint)] hover:text-[var(--text-secondary)]'}`}>
                  {uc.replace(/_/g, ' ').toUpperCase()} ({n})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-4">
              <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest mb-1">Cohort size</p>
              <p className="text-3xl font-mono text-[var(--text-primary)]">{filteredIds.length}</p>
            </CardContent></Card>
            <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-4">
              <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest mb-1">Mean composite</p>
              <p className={`text-3xl font-mono ${cohortMean >= 65 ? 'text-emerald-400' : cohortMean >= 40 ? 'text-amber-400' : 'text-rose-400'}`}>{cohortMean ?? '—'}</p>
            </CardContent></Card>
            <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-4">
              <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest mb-1">Dimensions covered</p>
              <p className="text-3xl font-mono text-[var(--text-primary)]">{dimEntries.length}</p>
            </CardContent></Card>
            <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-4">
              <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest mb-1">Composite spread</p>
              <p className="text-3xl font-mono text-[var(--text-primary)]">
                {composites.length ? `${Math.round(composites[composites.length - 1].composite)}–${Math.round(composites[0].composite)}` : '—'}
              </p>
            </CardContent></Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section>
              <h2 className="text-sm text-emerald-400 uppercase tracking-[0.18em] mb-3 font-mono">◆ Top 5 Cohort Strengths</h2>
              <div className="space-y-2">
                {topStrengths.map(([id, agg]) => (
                  <Card key={id} className="bg-transparent border-emerald-400/15"><CardContent className="p-4 flex items-center gap-3">
                    <Badge variant="outline" className="border-emerald-400/40 text-emerald-400 font-mono text-[10px]">{id}</Badge>
                    <span className="text-sm text-[var(--text-primary)] flex-1">{DIM_NAME[id] || id}</span>
                    <span className="text-lg font-mono text-emerald-400">{Math.round(agg.mean)}</span>
                  </CardContent></Card>
                ))}
              </div>
            </section>
            <section>
              <h2 className="text-sm text-rose-400 uppercase tracking-[0.18em] mb-3 font-mono">⨯ Top 5 Cohort Gaps</h2>
              <div className="space-y-2">
                {topGaps.map(([id, agg]) => (
                  <Card key={id} className="bg-transparent border-rose-400/15"><CardContent className="p-4 flex items-center gap-3">
                    <Badge variant="outline" className="border-rose-400/40 text-rose-400 font-mono text-[10px]">{id}</Badge>
                    <span className="text-sm text-[var(--text-primary)] flex-1">{DIM_NAME[id] || id}</span>
                    <span className="text-lg font-mono text-rose-400">{Math.round(agg.mean)}</span>
                  </CardContent></Card>
                ))}
              </div>
            </section>
          </div>

          <section>
            <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-[0.18em] mb-3 font-mono">Composite ranking</h2>
            <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-0">
              <table className="w-full text-xs">
                <thead><tr className="border-b border-white/[0.06]">
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono">#</th>
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono">Candidate</th>
                  <th className="text-right px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono">Composite</th>
                </tr></thead>
                <tbody>
                  {composites.map((c, i) => (
                    <tr key={c.sid} className="border-b border-white/[0.04] hover:bg-white/[0.015]">
                      <td className="px-4 py-2 text-[var(--text-faint)] font-mono">{String(i + 1).padStart(2, '0')}</td>
                      <td className="px-4 py-2 text-[var(--text-primary)]">{c.name}</td>
                      <td className="px-4 py-2 text-right">
                        <span className={`font-mono ${c.composite >= 65 ? 'text-emerald-400' : c.composite >= 40 ? 'text-amber-400' : 'text-rose-400'}`}>
                          {Math.round(c.composite)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent></Card>
          </section>
        </>
      )}
    </div>
  );
}
