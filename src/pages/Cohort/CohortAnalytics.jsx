// Cohort Analytics — aggregate view across N candidates
// Pulls all reports, lets user filter by use_case + date, and shows
// distribution per dimension, top strengths/gaps, and team composition.
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { getBestSessionReport, dedupeReportsBySession } from '@/api/sessionReport';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import {
  buildCohortSchema, COHORT_DEFAULTS,
  PAGE_FILTER_KEYS, pickSchema, scopeFilters,
} from './cohortFilters';
import { isMeasuredDimension, scoreValue } from '@/pages/Reports/dimensionVisibility';
import { mapWithConcurrency } from '@/lib/mapWithConcurrency';

const COHORT_MAX_SESSIONS = 50;
// Small enough not to flood the backend; each session costs 2 requests
const REPORT_FETCH_CONCURRENCY = 6;

// Cohort results are about people: neutral confidence scale, never red/green.
const TONE_STRENGTH = 'var(--sy-conf-high)';
const TONE_GAP = 'var(--sy-conf-low)';
const CARD = 'glass-card ring-0 py-0';

// Convert "D1-CE" -> "d1Ce" for glossary lookup.
function dimToGlossaryKey(code) {
  if (!code || typeof code !== 'string') return code;
  const [domain, suffix] = code.split('-');
  if (!suffix) return code;
  return `${domain.toLowerCase()}${suffix.charAt(0).toUpperCase()}${suffix.slice(1).toLowerCase()}`;
}

export default function CohortAnalytics() {
  const { t, i18n } = useTranslation('reports');
  const dimLabel = (code) => t(`glossary:dimension.name.${dimToGlossaryKey(code)}`, { defaultValue: code });
  const [reports, setReports] = useState(null);
  const [details, setDetails] = useState({}); // session_id -> full report
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const filters = useFilters({ defaults: COHORT_DEFAULTS });

  useEffect(() => {
    let cancelled = false;
    api.get('/reports').then(async (r) => {
      if (cancelled) return;
      const list = dedupeReportsBySession(Array.isArray(r.data) ? r.data : (r.data?.reports || []));
      setReports(list);
      const batch = list.slice(0, COHORT_MAX_SESSIONS);
      const results = await mapWithConcurrency(
        batch,
        REPORT_FETCH_CONCURRENCY,
        (item) => getBestSessionReport(item.session_id, ['admin', 'assessor'], i18n.language),
        (done) => { if (!cancelled) setProgress(Math.round((done / batch.length) * 100)); },
      );
      if (cancelled) return;
      const d = {};
      // A session without a full report is skipped
      results.forEach((res, i) => { if (res.status === 'fulfilled') d[batch[i].session_id] = res.value; });
      setDetails(d);
    }).catch((e) => { if (!cancelled) setError(translateError(e) || t('cohort.errors.loadReports')); });
    return () => { cancelled = true; };
  }, [t, i18n.language]);

  const useCases = useMemo(() => {
    if (!reports) return [];
    return [...new Set(reports.map(r => r.use_case).filter(Boolean))];
  }, [reports]);

  const schema = useMemo(() => buildCohortSchema(useCases), [useCases]);
  const pageSchema = useMemo(() => pickSchema(schema, PAGE_FILTER_KEYS), [schema]);
  const pageFilters = scopeFilters(filters, PAGE_FILTER_KEYS);

  const filteredIds = useMemo(() => {
    if (!reports) return [];
    return reports.filter(r => filters.values.useCase === 'all' || r.use_case === filters.values.useCase).map(r => r.session_id);
  }, [reports, filters.values.useCase]);

  // Aggregate per-dimension across cohort
  const dimAgg = useMemo(() => {
    const acc = {}; // dimId -> { scores: [], n_strong, n_mod, n_dev }
    for (const sid of filteredIds) {
      const dims = details[sid]?.layer_b?.dimensions || [];
      for (const d of dims) {
        if (!isMeasuredDimension(d)) continue;
        const score = scoreValue(d);
        if (!acc[d.dimension_id]) acc[d.dimension_id] = { scores: [], n_strong: 0, n_mod: 0, n_dev: 0 };
        acc[d.dimension_id].scores.push(score);
        if (score >= 65) acc[d.dimension_id].n_strong++;
        else if (score >= 40) acc[d.dimension_id].n_mod++;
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


  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      <PageHeader
        title={t('cohort.title')}
        subtitle={t('cohort.subtitle')}
        glowColor="amber"
      />

      {error && <p className="text-xs text-sy-bad">{error}</p>}

      {reports === null && <p className="text-sm text-sy-muted">{t('cohort.loadingReports')}</p>}
      {reports && progress < 100 && progress > 0 && (
        <div className="text-xs text-sy-muted flex items-center gap-3">
          <span>{t('cohort.hydrating')}</span>
          <div className="flex-1 h-2 bg-sy-well rounded-full overflow-hidden max-w-xs">
            <div className="h-full rounded-full bg-[var(--sy-pine-line)]" style={{ width: `${progress}%` }} />
          </div>
          <span className="tabular-nums font-semibold text-sy-text">{progress}%</span>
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
          {/* Use case scopes everything below; search + sort live with the ranking table they affect. */}
          <FilterBar schema={pageSchema} filters={pageFilters} t={t} />

          {/* No composite mean/range tiles and no composite ranking table:
              PRD Key Decision #4 bans a single overall score, and ranking named
              people by one is the case it exists for. */}
          <div className="grid grid-cols-2 gap-3">
            <Card className={CARD}><CardContent className="p-[18px]">
              <p className="text-[12.5px] [html[lang=ar]_&]:text-[14px] text-sy-muted mb-1.5">{t('cohort.stats.cohortSize')}</p>
              <p className="text-3xl font-semibold leading-none tracking-[-0.02em] tabular-nums text-sy-text">{filteredIds.length}</p>
            </CardContent></Card>
            <Card className={CARD}><CardContent className="p-[18px]">
              <p className="text-[12.5px] [html[lang=ar]_&]:text-[14px] text-sy-muted mb-1.5">{t('cohort.stats.dimensionsCovered')}</p>
              <p className="text-3xl font-semibold leading-none tracking-[-0.02em] tabular-nums text-sy-text">{dimEntries.length}</p>
            </CardContent></Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section>
              <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-sy-text mb-3">
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: TONE_STRENGTH }} />
                {t('cohort.sections.topStrengths')}
              </h2>
              <div className="space-y-2">
                {topStrengths.map(([id, agg]) => (
                  <Card key={id} className={`${CARD} !rounded-[22px]`}><CardContent className="p-4 flex items-center gap-3">
                    <Badge variant="outline" className="rounded-full border-transparent bg-sy-well text-sy-muted font-bold text-[11px]">{id}</Badge>
                    <span className="text-sm font-semibold text-sy-text flex-1">{dimLabel(id)}</span>
                    <span className="text-lg font-semibold tabular-nums text-sy-text">{Math.round(agg.mean)}</span>
                  </CardContent></Card>
                ))}
              </div>
            </section>
            <section>
              <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-sy-text mb-3">
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: TONE_GAP }} />
                {t('cohort.sections.topGaps')}
              </h2>
              <div className="space-y-2">
                {topGaps.map(([id, agg]) => (
                  <Card key={id} className={`${CARD} !rounded-[22px]`}><CardContent className="p-4 flex items-center gap-3">
                    <Badge variant="outline" className="rounded-full border-transparent bg-sy-well text-sy-muted font-bold text-[11px]">{id}</Badge>
                    <span className="text-sm font-semibold text-sy-text flex-1">{dimLabel(id)}</span>
                    <span className="text-lg font-semibold tabular-nums text-sy-text">{Math.round(agg.mean)}</span>
                  </CardContent></Card>
                ))}
              </div>
            </section>
          </div>

        </>
      )}
    </div>
  );
}
