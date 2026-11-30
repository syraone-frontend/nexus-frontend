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
import { isMeasuredDimension, normalizedOutputState, scoreValue } from '@/pages/Reports/dimensionVisibility';
import { TONE } from '@/lib/chartTheme';

const MAX_SELECTIONS = 5;
// One tone per selected candidate (max 5). SERIES without tomato: tomato means
// error, and a person is never an error. The fifth is a lighter pine.
const PALETTE = [TONE.pine, TONE.butter, TONE.ink, TONE.faint, 'color-mix(in srgb, var(--sy-pine-line) 45%, transparent)'];
const tint = (tone, pct) => `color-mix(in srgb, ${tone} ${pct}%, transparent)`;
const CARD = 'glass-card ring-0 py-0';
const TH = 'px-3 py-2.5 text-xs font-semibold text-sy-muted';

const shortId = (sid) => String(sid || '').slice(0, 8).toUpperCase();

/**
 * Candidate name + session ID, used everywhere a candidate is named on this
 * page. Two people can share a name ("Nagham Essam" twice), so the full name
 * wraps instead of being cut, and the ID always sits right under it.
 */
function CandidateLabel({ name, assessment, sid, t, nameClassName = 'text-sm font-semibold text-sy-text', extra = null, align = 'start' }) {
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
          className="font-semibold tabular-nums text-sy-muted bg-sy-well rounded-full px-2 py-px"
        >
          #{id}
        </bdi>
        {extra && <span className="text-sy-muted">{extra}</span>}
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

// The report shows DOWNGRADED dimensions as "score withheld"; Compare must not
// reveal those numbers either.
function isComparable(d) {
  return isMeasuredDimension(d) && normalizedOutputState(d) !== 'DOWNGRADED';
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
    // A load error belongs to the card that failed; don't leave it on screen
    // after that card is deselected or another one is picked (BUG-22).
    setError('');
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
      for (const d of dims) if (isComparable(d)) ids.add(d.dimension_id);
    }
    return [...ids].sort();
  }, [selected, reportData]);

  const scoreFor = useCallback((sid, dimId) => {
    const dims = reportData[sid]?.layer_b?.dimensions || [];
    const d = dims.find(x => x.dimension_id === dimId && isComparable(x));
    return scoreValue(d);
  }, [reportData]);

  function assessmentOf(sid) {
    const row = allReports?.find(r => r.session_id === sid) || { session_id: sid };
    return assessmentNameFor(row, assessmentNames);
  }

  function subjectOf(sid) {
    return reportData[sid]?.layer_a?.subject_name || allReports?.find(r => r.session_id === sid)?.subject_name || sid.slice(0, 8);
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
    <div className="space-y-8 max-w-6xl mx-auto">
      <PageHeader
        title={t('compare.title')}
        subtitle={t('compare.subtitle')}
        glowColor="amber"
      />

      {error && <p className="text-xs text-sy-bad">{error}</p>}

      {/* Candidate picker */}
      <Card className={CARD}>
        <CardContent className="p-[18px] space-y-4">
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
            <Badge variant="outline" className="h-auto rounded-full border-sy-line-2 px-3 py-1 text-xs font-semibold tabular-nums text-sy-text">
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
              className="h-[42px] rounded-full px-[18px] text-[13.5px] font-semibold bg-sy-ink text-sy-on-ink hover:bg-sy-ink hover:brightness-115 dark:hover:brightness-92 border-0 disabled:opacity-45"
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
                    className="flex items-start gap-2 max-w-full rounded-[14px] border ps-3 pe-2 py-1.5 bg-sy-glass-2"
                    style={{ borderColor: tint(PALETTE[idx], 55) }}
                  >
                    <span className="w-2.5 h-2.5 rounded-full shrink-0 mt-1" style={{ background: PALETTE[idx] }} />
                    <CandidateLabel name={name} assessment={assessmentOf(sid)} sid={sid} t={t} nameClassName="text-xs font-semibold text-sy-text" />
                    <button
                      type="button"
                      onClick={() => toggleSelect(sid)}
                      aria-label={t('compare.selection.remove', { name, id: shortId(sid) })}
                      title={t('compare.selection.remove', { name, id: shortId(sid) })}
                      className="shrink-0 grid place-items-center size-6 leading-none text-sy-muted hover:text-sy-text hover:bg-sy-well rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--sy-text)]"
                    >
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {selected.length < 2 && (
            <p className="text-xs text-sy-muted">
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
                  className={`text-start p-3 rounded-[18px] border transition-colors ${
                    isSel ? 'border-[color-mix(in_srgb,var(--sy-butter-stroke)_70%,transparent)] bg-[color-mix(in_srgb,var(--sy-butter)_16%,transparent)]'
                         : 'border-sy-line bg-sy-glass hover:border-sy-line-2 hover:bg-sy-glass-2'
                  } ${!isSel && selected.length >= MAX_SELECTIONS ? 'opacity-45 cursor-not-allowed' : ''}`}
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
                    {loadingIds.has(r.session_id) && <span className="text-[11px] font-semibold text-sy-muted">{t('compare.search.loading')}</span>}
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
        <Card className={CARD}>
          <CardContent className="p-[18px]">
            <p className="text-sm text-sy-muted">
              {t('compare.errors.nothingComparable', {
                defaultValue: 'These candidates have no measured dimensions in common, so there is nothing to compare yet. Dimensions that were suppressed as not reliably measured are excluded.',
              })}
            </p>
          </CardContent>
        </Card>
      )}

      {selected.length >= 2 && (
        <>
          {/* Candidate strip. No composite number: PRD Key Decision #4 bans
              an omnibus score, so Compare stays per-dimension only. */}
          {/* Wraps to more rows on narrow screens instead of squeezing names and IDs */}
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(9.5rem, 1fr))' }}>
            {selected.map((sid, idx) => {
              return (
                <Card key={sid} className={`${CARD} !rounded-[22px]`}>
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-start gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0 mt-1" style={{ background: PALETTE[idx] }} />
                      <CandidateLabel name={subjectOf(sid)} assessment={assessmentOf(sid)} sid={sid} t={t} nameClassName="text-xs font-semibold text-sy-text" />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Gap insight */}
          {biggestGap && (
            <div className="bg-[color-mix(in_srgb,var(--sy-butter)_18%,transparent)] border border-[color-mix(in_srgb,var(--sy-butter-stroke)_45%,transparent)] rounded-[18px] p-4 text-xs text-sy-text">
              <strong className="text-[var(--sy-butter-ink)]">{t('compare.gap.label')}</strong>: <strong className="text-sy-text">{dimLabel(biggestGap.dim)}</strong> — {t('compare.gap.body', { spread: biggestGap.spread })}
            </div>
          )}

          {/* Dimension matrix */}
          <Card className={CARD}>
            <CardContent className="p-[6px] overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-sy-line">
                    <th className={`${TH} text-start align-bottom`}>{t('compare.table.dimension')}</th>
                    {selected.map((sid, idx) => (
                      <th key={sid} scope="col" className="px-3 py-2.5 text-center align-bottom font-normal min-w-[7.5rem] max-w-[12rem]">
                        {/* Full name, not just the first word: two candidates can share one */}
                        <span className="flex items-start justify-center gap-2">
                          <span className="w-2 h-2 rounded-full shrink-0 mt-1" style={{ background: PALETTE[idx] }} />
                          <CandidateLabel
                            name={subjectOf(sid)}
                            assessment={assessmentOf(sid)}
                            sid={sid}
                            t={t}
                            align="center"
                            nameClassName="text-xs font-semibold text-sy-text"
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
                      <tr key={d} className="border-b border-sy-line last:border-b-0 hover:bg-sy-well">
                        <td className="px-4 py-3">
                          <div className="flex items-baseline gap-3">
                            <span className="text-[11px] font-bold text-sy-muted w-14 shrink-0 whitespace-nowrap tabular-nums">{d}</span>
                            <span className="font-semibold text-sy-text">{dimLabel(d)}</span>
                          </div>
                        </td>
                        {scores.map((v, i) => (
                          <td key={i} className="px-3 py-3 text-center tabular-nums">
                            {v == null ? (
                              <span className="text-sy-faint">—</span>
                            ) : (
                              <span className={v === max ? 'font-bold text-sy-text underline decoration-2 decoration-[var(--sy-conf-high)] underline-offset-4' : 'text-sy-text'}>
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
        <p className="text-sm text-sy-muted text-center py-8">{t('compare.selectMore')}</p>
      )}
    </div>
  );
}
