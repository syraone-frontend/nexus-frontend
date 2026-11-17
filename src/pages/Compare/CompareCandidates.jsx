// Candidate Comparison — side-by-side N-way view of dimension profiles
// Loads from /reports list, lets user select 2-5 candidates, pulls their
// report data, and renders a comparison chart + strength/gap callouts.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { glossaryLabel } from '@/i18n/enumLabel';
import { getBestSessionReport, dedupeReportsBySession } from '@/api/sessionReport';
import { useAssessmentNames, withAssessmentNames, assessmentNameFor } from '@/api/assessmentNames';
import CandidateAssessmentName from '@/components/common/CandidateAssessmentName';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import {
  COMPARE_PICKER_DEFAULTS,
  buildAssessmentOptions,
  buildCompareFilterSchema,
  filterPicks,
} from '@/lib/pickerFilters';
import { isMeasuredDimension, scoreValue } from '@/pages/Reports/dimensionVisibility';

const MAX_SELECTIONS = 5;
const PALETTE = ['#5be9d3', '#f4c772', '#e07a5f', '#a78bfa', '#34d399'];

const shortId = (sid) => String(sid || '').slice(0, 8).toUpperCase();

/**
 * Candidate name + session ID, used everywhere a candidate is named on this
 * page. Two people can share a name ("Nagham Essam" twice), so the full name
 * wraps instead of being cut, and the ID always sits right under it.
 */
function CandidateLabel({ name, assessment, sid, t, nameClassName = 'text-sm text-[var(--text-primary)]', extra = null, align = 'start' }) {
  const id = shortId(sid);
  const idLabel = t('compare.candidateId', { id });
  return (
    <span className={`flex flex-col min-w-0 gap-0.5 ${align === 'center' ? 'items-center text-center' : 'items-start text-start'}`}>
      {/* "Name – Assessment": one candidate can have several assessments */}
      <CandidateAssessmentName name={name} assessment={assessment} className={nameClassName} />
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-tight">
        <bdi
          dir="ltr"
          aria-label={idLabel}
          className="font-mono tracking-wide text-[var(--text-secondary)] bg-white/[0.06] border border-white/[0.08] rounded px-1.5 py-px"
        >
          #{id}
        </bdi>
        {extra && <span className="text-[var(--text-faint)]">{extra}</span>}
      </span>
    </span>
  );
}

// Convert a dimension code like "D1-CE" -> "d1Ce" for glossary lookup.
function dimToGlossaryKey(code) {
  if (!code || typeof code !== 'string') return code;
  const [domain, suffix] = code.split('-');
  if (!suffix) return code;
  return `${domain.toLowerCase()}${suffix.charAt(0).toUpperCase()}${suffix.slice(1).toLowerCase()}`;
}

export default function CompareCandidates() {
  const { t, i18n } = useTranslation(['reports', 'glossary']);
  const dimLabel = (code) => t(`glossary:dimension.name.${dimToGlossaryKey(code)}`, { defaultValue: code });
  const [allReports, setAllReports] = useState(null);
  const pickFilters = useFilters({ defaults: COMPARE_PICKER_DEFAULTS });
  const [selected, setSelected] = useState([]); // array of session_id
  const [reportData, setReportData] = useState({}); // session_id -> report obj
  const [loadingIds, setLoadingIds] = useState(new Set());
  const [error, setError] = useState('');
  const assessmentNames = useAssessmentNames();

  useEffect(() => {
    api.get('/reports').then(r => {
      setAllReports(dedupeReportsBySession(Array.isArray(r.data) ? r.data : (r.data?.reports || [])));
    }).catch((e) => setError(translateError(e) || t('compare.errors.loadReports')));
  }, [t]);

  async function toggleSelect(sessionId) {
    if (selected.includes(sessionId)) {
      setSelected(selected.filter(s => s !== sessionId));
      return;
    }
    if (selected.length >= MAX_SELECTIONS) return;
    setSelected([...selected, sessionId]);
    if (!reportData[sessionId]) {
      setLoadingIds((s) => new Set([...s, sessionId]));
      try {
        const data = await getBestSessionReport(sessionId, ['admin', 'assessor'], i18n.language);
        setReportData((prev) => ({ ...prev, [sessionId]: data }));
      } catch (e) {
        setError(e.code === 'NO_FULL_REPORT'
          ? t('compare.errors.noFullReport', { id: sessionId.slice(0, 8) })
          : t('compare.errors.loadReportPrefix', { id: sessionId.slice(0, 8) }));
      } finally {
        setLoadingIds((s) => { const n = new Set(s); n.delete(sessionId); return n; });
      }
    }
  }

  const namedReports = useMemo(
    () => withAssessmentNames(allReports || [], assessmentNames),
    [allReports, assessmentNames],
  );

  const filteredReports = useMemo(
    () => filterPicks(namedReports, pickFilters.values),
    [namedReports, pickFilters.values],
  );

  // Assessment options follow the Use case filter, so combining the two never
  // offers an assessment that would match nobody.
  const { useCase, assessment } = pickFilters.values;
  const pickerSchema = useMemo(() => {
    const inUseCase = useCase === 'any' ? namedReports : namedReports.filter((r) => r.use_case === useCase);
    return buildCompareFilterSchema(buildAssessmentOptions(inUseCase, assessment, i18n.language));
  }, [namedReports, useCase, assessment, i18n.language]);

  // Matrix of selected × all dims
  const dimRows = useMemo(() => {
    const ids = new Set();
    for (const sid of selected) {
      const dims = reportData[sid]?.layer_b?.dimensions || [];
      for (const d of dims) if (isMeasuredDimension(d)) ids.add(d.dimension_id);
    }
    return [...ids].sort();
  }, [selected, reportData]);

  const scoreFor = useCallback((sid, dimId) => {
    const dims = reportData[sid]?.layer_b?.dimensions || [];
    const d = dims.find(x => x.dimension_id === dimId && isMeasuredDimension(x));
    return scoreValue(d);
  }, [reportData]);

  function assessmentOf(sid) {
    const row = allReports?.find(r => r.session_id === sid) || { session_id: sid };
    return assessmentNameFor(row, assessmentNames);
  }

  function subjectOf(sid) {
    return reportData[sid]?.layer_a?.subject_name || allReports?.find(r => r.session_id === sid)?.subject_name || sid.slice(0, 8);
  }

  function compositeOf(sid) {
    const dims = reportData[sid]?.layer_b?.dimensions || [];
    const vis = dims.filter(isMeasuredDimension);
    if (!vis.length) return null;
    return Math.round(vis.reduce((a, d) => a + scoreValue(d), 0) / vis.length);
  }

  const biggestGap = useMemo(() => {
    if (selected.length < 2 || !dimRows.length) return null;
    let bestDim = null, bestSpread = -1;
    for (const d of dimRows) {
      const scores = selected.map(s => scoreFor(s, d)).filter(v => v != null);
      if (scores.length < 2) continue;
      const spread = Math.max(...scores) - Math.min(...scores);
      if (spread > bestSpread) { bestSpread = spread; bestDim = d; }
    }
    return bestDim ? { dim: bestDim, spread: Math.round(bestSpread) } : null;
  }, [selected, dimRows, scoreFor]);

  return (
    <div className="space-y-8 max-w-6xl">
      <PageHeader
        title={t('compare.title')}
        subtitle={t('compare.subtitle')}
        glowColor="amber"
      />

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {/* Candidate picker */}
      <Card className="bg-transparent border-white/[0.08]">
        <CardContent className="p-5 space-y-4">
          {allReports && allReports.length === 0 ? (
            <EmptyState
              icon="◇"
              title={t('compare.empty.title', { defaultValue: 'No completed assessments yet' })}
              description={t('compare.empty.desc', { defaultValue: 'Side-by-side comparisons appear here once your candidates finish their assessments and reports are generated.' })}
            />
          ) : (
          <>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex-1">
              <FilterBar schema={pickerSchema} filters={pickFilters} t={t} shown={filteredReports.length} total={allReports?.length || 0} />
            </div>
            <Badge variant="outline" className="border-white/10 font-mono">
              {t('compare.search.selectedBadge', { n: selected.length, max: MAX_SELECTIONS })}
            </Badge>
            {/* The comparison renders reactively below, but selecting candidates
                offered no action or feedback — users reported reaching "4 / 5
                selected" with nothing to click and no explanation. */}
            <Button
              type="button"
              disabled={selected.length < 2 || loadingIds.size > 0}
              onClick={() => {
                document.getElementById('compare-results')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/30 disabled:opacity-40"
            >
              {t('compare.actions.compareSelected', { defaultValue: 'Compare selected' })}
            </Button>
          </div>
          {/* Who is selected, by name and ID, right next to "Compare selected":
              the cards themselves can be scrolled or filtered out of view. */}
          {selected.length > 0 && (
            <ul aria-label={t('compare.selection.heading')} className="flex flex-wrap gap-2">
              {selected.map((sid, idx) => {
                const name = subjectOf(sid);
                return (
                  <li
                    key={sid}
                    className="flex items-start gap-2 max-w-full rounded-lg border px-2.5 py-1.5 bg-white/[0.02]"
                    style={{ borderColor: `${PALETTE[idx]}66` }}
                  >
                    <span className="w-2.5 h-2.5 rounded-full shrink-0 mt-1" style={{ background: PALETTE[idx] }} />
                    <CandidateLabel name={name} assessment={assessmentOf(sid)} sid={sid} t={t} nameClassName="text-xs text-[var(--text-primary)]" />
                    <button
                      type="button"
                      onClick={() => toggleSelect(sid)}
                      aria-label={t('compare.selection.remove', { name, id: shortId(sid) })}
                      title={t('compare.selection.remove', { name, id: shortId(sid) })}
                      className="shrink-0 -me-1 px-1 leading-none text-[var(--text-faint)] hover:text-[var(--text-primary)] rounded focus-visible:outline focus-visible:outline-1 focus-visible:outline-cyan-400/60"
                    >
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {selected.length < 2 && (
            <p className="text-xs text-[var(--text-faint)]">
              {t('compare.actions.needTwo', { defaultValue: 'Select at least two candidates to compare.' })}
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-80 overflow-y-auto pe-2">
            {filteredReports.slice(0, 100).map(r => {
              const isSel = selected.includes(r.session_id);
              const color = isSel ? PALETTE[selected.indexOf(r.session_id)] : null;
              return (
                <button
                  key={r.session_id}
                  type="button"
                  onClick={() => toggleSelect(r.session_id)}
                  disabled={!isSel && selected.length >= MAX_SELECTIONS}
                  aria-pressed={isSel}
                  className={`text-start p-3 rounded-lg border transition-colors ${
                    isSel ? 'border-amber-400/40 bg-amber-400/[0.05]'
                         : 'border-white/[0.06] hover:border-white/[0.12] hover:bg-white/[0.015]'
                  } ${!isSel && selected.length >= MAX_SELECTIONS ? 'opacity-30 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-start gap-3">
                    {color && <span className="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5" style={{ background: color }} />}
                    <div className="min-w-0 flex-1">
                      <CandidateLabel
                        name={r.subject_name || '—'}
                        assessment={r.assessment_name}
                        sid={r.session_id}
                        t={t}
                        extra={glossaryLabel(t, 'useCase', r.use_case)}
                      />
                    </div>
                    {loadingIds.has(r.session_id) && <span className="text-[10px] text-amber-400 font-mono">{t('compare.search.loading')}</span>}
                  </div>
                </button>
              );
            })}
          </div>
          </>
          )}
        </CardContent>
      </Card>

      <div id="compare-results" />

      {selected.length >= 2 && dimRows.length === 0 && loadingIds.size === 0 && (
        <Card className="bg-transparent border-white/[0.08]">
          <CardContent className="p-5">
            <p className="text-sm text-[var(--text-muted)]">
              {t('compare.errors.nothingComparable', {
                defaultValue: 'These candidates have no measured dimensions in common, so there is nothing to compare yet. Dimensions that were suppressed as not reliably measured are excluded.',
              })}
            </p>
          </CardContent>
        </Card>
      )}

      {selected.length >= 2 && (
        <>
          {/* Composite strip */}
          {/* Wraps to more rows on narrow screens instead of squeezing names and IDs */}
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(9.5rem, 1fr))' }}>
            {selected.map((sid, idx) => {
              const c = compositeOf(sid);
              return (
                <Card key={sid} className="bg-transparent border-white/[0.08]">
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-start gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0 mt-1" style={{ background: PALETTE[idx] }} />
                      <CandidateLabel name={subjectOf(sid)} assessment={assessmentOf(sid)} sid={sid} t={t} nameClassName="text-xs text-[var(--text-secondary)]" />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-mono font-light text-[var(--text-primary)]">{c ?? '—'}</span>
                      <span className="text-[10px] text-[var(--text-faint)]">{t('compare.composite.unit')}</span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Gap insight */}
          {biggestGap && (
            <div className="bg-amber-400/[0.05] border border-amber-400/20 rounded-lg p-4 text-xs text-[var(--text-secondary)]">
              <strong className="text-amber-400">{t('compare.gap.label')}</strong>: <strong className="text-[var(--text-primary)]">{dimLabel(biggestGap.dim)}</strong> — {t('compare.gap.body', { spread: biggestGap.spread })}
            </div>
          )}

          {/* Dimension matrix */}
          <Card className="bg-transparent border-white/[0.08]">
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06]">
                    <th className="text-start align-bottom px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono">{t('compare.table.dimension')}</th>
                    {selected.map((sid, idx) => (
                      <th key={sid} scope="col" className="px-3 py-3 text-center align-bottom font-normal min-w-[7.5rem] max-w-[12rem]">
                        {/* Full name, not just the first word: two candidates can share one */}
                        <span className="flex items-start justify-center gap-2">
                          <span className="w-2 h-2 rounded-full shrink-0 mt-1" style={{ background: PALETTE[idx] }} />
                          <CandidateLabel
                            name={subjectOf(sid)}
                            assessment={assessmentOf(sid)}
                            sid={sid}
                            t={t}
                            align="center"
                            nameClassName="text-xs font-semibold text-[var(--text-secondary)]"
                          />
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {dimRows.map(d => {
                    const scores = selected.map(s => scoreFor(s, d));
                    const valid = scores.filter(v => v != null);
                    const max = valid.length ? Math.max(...valid) : null;
                    return (
                      <tr key={d} className="border-b border-white/[0.04] hover:bg-white/[0.015]">
                        <td className="px-4 py-3">
                          <div className="flex items-baseline gap-3">
                            <span className="text-[10px] text-[var(--text-faint)] w-12 shrink-0 font-mono">{d}</span>
                            <span className="text-[var(--text-primary)]">{dimLabel(d)}</span>
                          </div>
                        </td>
                        {scores.map((v, i) => (
                          <td key={i} className="px-3 py-3 text-center tabular-nums font-mono">
                            {v == null ? (
                              <span className="text-[var(--text-faint)]">—</span>
                            ) : (
                              <span className={v === max ? 'text-emerald-400 font-semibold' : 'text-[var(--text-primary)]'}>
                                {Math.round(v)}
                              </span>
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}

      {selected.length === 1 && (
        <p className="text-sm text-[var(--text-faint)] text-center py-8">{t('compare.selectMore')}</p>
      )}
    </div>
  );
}
