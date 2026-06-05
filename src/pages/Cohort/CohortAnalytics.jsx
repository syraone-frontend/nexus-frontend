// Cohort Analytics — aggregate view across N candidates
// Pulls all reports, lets user filter by use_case + date, and shows
// distribution per dimension, top strengths/gaps, and team composition.
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
import { getBestSessionReport, dedupeReportsBySession } from '@/api/sessionReport';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

// Convert "D1-CE" -> "d1Ce" for glossary lookup.
function dimToGlossaryKey(code) {
  if (!code || typeof code !== 'string') return code;
  const [domain, suffix] = code.split('-');
  if (!suffix) return code;
  return `${domain.toLowerCase()}${suffix.charAt(0).toUpperCase()}${suffix.slice(1).toLowerCase()}`;
}

// Convert snake_case use_case enum -> camelCase for glossary lookup.
function snakeToCamel(s) {
  if (!s || typeof s !== 'string') return s;
  return s.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

export default function CohortAnalytics() {
  const { t } = useTranslation('reports');
  const dimLabel = (code) => t(`glossary:dimension.name.${dimToGlossaryKey(code)}`, { defaultValue: code });
  const ucLabel = (uc) => t(`glossary:useCase.${snakeToCamel(uc)}`, { defaultValue: (uc || '').replace(/_/g, ' ').toUpperCase() });
  const [reports, setReports] = useState(null);
  const [details, setDetails] = useState({}); // session_id -> full report
  const [error, setError] = useState('');
  const [useCaseFilter, setUseCaseFilter] = useState('');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    api.get('/reports').then(async (r) => {
      const list = dedupeReportsBySession(Array.isArray(r.data) ? r.data : (r.data?.reports || []));
      setReports(list);
      const d = {};
      let done = 0;
      for (const item of list.slice(0, 50)) {
        try {
          d[item.session_id] = await getBestSessionReport(item.session_id);
        } catch { /* no full report for this session — skip */ }
        done++;
        setProgress(Math.round((done / Math.min(50, list.length)) * 100));
      }
      setDetails(d);
    }).catch((e) => setError(e.response?.data?.detail || t('cohort.errors.loadReports')));
  }, [t]);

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
    // Fall back to the candidate name from the report list when the report's
    // own layer_a.subject_name is empty.
    const nameBySession = {};
    for (const r of reports || []) {
      if (r.subject_name && !nameBySession[r.session_id]) nameBySession[r.session_id] = r.subject_name;
    }
    const out = [];
    for (const sid of filteredIds) {
      const dims = (details[sid]?.layer_b?.dimensions || []).filter(d => d.output_state !== 'HIDDEN' && d.standardized_score != null);
      if (!dims.length) continue;
      out.push({
        sid,
        composite: dims.reduce((a, d) => a + d.standardized_score, 0) / dims.length,
        name: details[sid]?.layer_a?.subject_name || nameBySession[sid] || sid.slice(0, 8),
      });
    }
    return out.sort((a, b) => b.composite - a.composite);
  }, [filteredIds, details, reports]);

  const cohortMean = composites.length ? Math.round(composites.reduce((a, c) => a + c.composite, 0) / composites.length) : null;

  return (
    <div className="space-y-8 max-w-6xl">
      <PageHeader
        title={t('cohort.title')}
        subtitle={t('cohort.subtitle')}
        glowColor="amber"
      />

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {reports === null && <p className="text-sm text-[var(--text-faint)]">{t('cohort.loadingReports')}</p>}
      {reports && progress < 100 && progress > 0 && (
        <div className="text-xs text-[var(--text-faint)] flex items-center gap-3">
          <span>{t('cohort.hydrating')}</span>
          <div className="flex-1 h-1 bg-white/5 rounded overflow-hidden max-w-xs">
            <div className="h-full bg-amber-400 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <span className="font-mono">{progress}%</span>
        </div>
      )}

      {reports && reports.length === 0 && (
        <EmptyState
          icon="◇"
          title={t('cohort.empty.title', { defaultValue: 'No completed assessments yet' })}
          description={t('cohort.empty.desc', { defaultValue: 'Cohort analytics appear once you have completed assessments to aggregate.' })}
        />
      )}

      {reports && reports.length > 0 && (
        <>
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={() => setUseCaseFilter('')} className={`text-[10px] px-3 py-1.5 rounded-full border tracking-widest font-mono ${useCaseFilter === '' ? 'bg-amber-400/15 border-amber-400/40 text-amber-400' : 'border-white/10 text-[var(--text-faint)] hover:text-[var(--text-secondary)]'}`}>
              {t('cohort.filters.all', { count: reports.length })}
            </button>
            {useCases.map(uc => {
              const n = reports.filter(r => r.use_case === uc).length;
              return (
                <button key={uc} onClick={() => setUseCaseFilter(uc)} className={`text-[10px] px-3 py-1.5 rounded-full border tracking-widest font-mono ${useCaseFilter === uc ? 'bg-amber-400/15 border-amber-400/40 text-amber-400' : 'border-white/10 text-[var(--text-faint)] hover:text-[var(--text-secondary)]'}`}>
                  {ucLabel(uc)} ({n})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-4">
              <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest mb-1">{t('cohort.stats.cohortSize')}</p>
              <p className="text-3xl font-mono text-[var(--text-primary)]">{filteredIds.length}</p>
            </CardContent></Card>
            <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-4">
              <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest mb-1">{t('cohort.stats.meanComposite')}</p>
              <p className={`text-3xl font-mono ${cohortMean >= 65 ? 'text-emerald-400' : cohortMean >= 40 ? 'text-amber-400' : 'text-rose-400'}`}>{cohortMean ?? '—'}</p>
            </CardContent></Card>
            <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-4">
              <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest mb-1">{t('cohort.stats.dimensionsCovered')}</p>
              <p className="text-3xl font-mono text-[var(--text-primary)]">{dimEntries.length}</p>
            </CardContent></Card>
            <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-4">
              <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest mb-1">{t('cohort.stats.compositeSpread')}</p>
              <p className="text-3xl font-mono text-[var(--text-primary)]">
                {composites.length ? `${Math.round(composites[composites.length - 1].composite)}–${Math.round(composites[0].composite)}` : '—'}
              </p>
            </CardContent></Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section>
              <h2 className="text-sm text-emerald-400 uppercase tracking-[0.18em] mb-3 font-mono">{t('cohort.sections.topStrengths')}</h2>
              <div className="space-y-2">
                {topStrengths.map(([id, agg]) => (
                  <Card key={id} className="bg-transparent border-emerald-400/15"><CardContent className="p-4 flex items-center gap-3">
                    <Badge variant="outline" className="border-emerald-400/40 text-emerald-400 font-mono text-[10px]">{id}</Badge>
                    <span className="text-sm text-[var(--text-primary)] flex-1">{dimLabel(id)}</span>
                    <span className="text-lg font-mono text-emerald-400">{Math.round(agg.mean)}</span>
                  </CardContent></Card>
                ))}
              </div>
            </section>
            <section>
              <h2 className="text-sm text-rose-400 uppercase tracking-[0.18em] mb-3 font-mono">{t('cohort.sections.topGaps')}</h2>
              <div className="space-y-2">
                {topGaps.map(([id, agg]) => (
                  <Card key={id} className="bg-transparent border-rose-400/15"><CardContent className="p-4 flex items-center gap-3">
                    <Badge variant="outline" className="border-rose-400/40 text-rose-400 font-mono text-[10px]">{id}</Badge>
                    <span className="text-sm text-[var(--text-primary)] flex-1">{dimLabel(id)}</span>
                    <span className="text-lg font-mono text-rose-400">{Math.round(agg.mean)}</span>
                  </CardContent></Card>
                ))}
              </div>
            </section>
          </div>

          <section>
            <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-[0.18em] mb-3 font-mono">{t('cohort.sections.compositeRanking')}</h2>
            <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-0">
              <table className="w-full text-xs">
                <thead><tr className="border-b border-white/[0.06]">
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono">{t('cohort.table.rank')}</th>
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono">{t('cohort.table.candidate')}</th>
                  <th className="text-right px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono">{t('cohort.table.composite')}</th>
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
