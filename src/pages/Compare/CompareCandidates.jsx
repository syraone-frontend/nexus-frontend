// Candidate Comparison — side-by-side N-way view of dimension profiles
// Loads from /reports list, lets user select 2-5 candidates, pulls their
// report data, and renders a comparison chart + strength/gap callouts.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
import { getBestSessionReport, dedupeReportsBySession } from '@/api/sessionReport';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

const MAX_SELECTIONS = 5;
const PALETTE = ['#5be9d3', '#f4c772', '#e07a5f', '#a78bfa', '#34d399'];

// Convert a dimension code like "D1-CE" -> "d1Ce" for glossary lookup.
function dimToGlossaryKey(code) {
  if (!code || typeof code !== 'string') return code;
  const [domain, suffix] = code.split('-');
  if (!suffix) return code;
  return `${domain.toLowerCase()}${suffix.charAt(0).toUpperCase()}${suffix.slice(1).toLowerCase()}`;
}

export default function CompareCandidates() {
  const { t } = useTranslation('reports');
  const dimLabel = (code) => t(`glossary:dimension.name.${dimToGlossaryKey(code)}`, { defaultValue: code });
  const [allReports, setAllReports] = useState(null);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState([]); // array of session_id
  const [reportData, setReportData] = useState({}); // session_id -> report obj
  const [loadingIds, setLoadingIds] = useState(new Set());
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/reports').then(r => {
      setAllReports(dedupeReportsBySession(Array.isArray(r.data) ? r.data : (r.data?.reports || [])));
    }).catch((e) => setError(e.response?.data?.detail || t('compare.errors.loadReports')));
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
        const data = await getBestSessionReport(sessionId);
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

  const filteredReports = useMemo(() => {
    if (!allReports) return [];
    const q = filter.toLowerCase();
    return allReports.filter(r => {
      if (!q) return true;
      return (r.subject_name || '').toLowerCase().includes(q) ||
             (r.session_id || '').toLowerCase().includes(q) ||
             (r.use_case || '').toLowerCase().includes(q);
    });
  }, [allReports, filter]);

  // Matrix of selected × all dims
  const dimRows = useMemo(() => {
    const ids = new Set();
    for (const sid of selected) {
      const dims = reportData[sid]?.layer_b?.dimensions || [];
      for (const d of dims) if (d.output_state !== 'HIDDEN') ids.add(d.dimension_id);
    }
    return [...ids].sort();
  }, [selected, reportData]);

  function scoreFor(sid, dimId) {
    const dims = reportData[sid]?.layer_b?.dimensions || [];
    const d = dims.find(x => x.dimension_id === dimId);
    return d?.standardized_score ?? null;
  }

  function subjectOf(sid) {
    return reportData[sid]?.layer_a?.subject_name || allReports?.find(r => r.session_id === sid)?.subject_name || sid.slice(0, 8);
  }

  function compositeOf(sid) {
    const dims = reportData[sid]?.layer_b?.dimensions || [];
    const vis = dims.filter(d => d.output_state !== 'HIDDEN' && d.standardized_score != null);
    if (!vis.length) return null;
    return Math.round(vis.reduce((a, d) => a + d.standardized_score, 0) / vis.length);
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
  }, [selected, dimRows, reportData]);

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
          <div className="flex items-center gap-3">
            <Input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={allReports ? t('compare.search.placeholderLoaded', { count: allReports.length }) : t('compare.search.placeholderLoading')}
              className="bg-transparent border-white/[0.08] flex-1"
            />
            <Badge variant="outline" className="border-white/10 font-mono">
              {t('compare.search.selectedBadge', { n: selected.length, max: MAX_SELECTIONS })}
            </Badge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-80 overflow-y-auto pr-2">
            {filteredReports.slice(0, 100).map(r => {
              const isSel = selected.includes(r.session_id);
              const color = isSel ? PALETTE[selected.indexOf(r.session_id)] : null;
              return (
                <button
                  key={r.session_id}
                  type="button"
                  onClick={() => toggleSelect(r.session_id)}
                  disabled={!isSel && selected.length >= MAX_SELECTIONS}
                  className={`text-left p-3 rounded-lg border transition-colors ${
                    isSel ? 'border-amber-400/40 bg-amber-400/[0.05]'
                         : 'border-white/[0.06] hover:border-white/[0.12] hover:bg-white/[0.015]'
                  } ${!isSel && selected.length >= MAX_SELECTIONS ? 'opacity-30 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center gap-3">
                    {color && <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} />}
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-[var(--text-primary)] truncate">{r.subject_name || '—'}</div>
                      <div className="text-[10px] text-[var(--text-faint)] font-mono tracking-wider uppercase">
                        {(r.use_case || '').replace(/_/g, ' ')} · {r.session_id?.slice(0, 8)}
                      </div>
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

      {selected.length >= 2 && (
        <>
          {/* Composite strip */}
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${selected.length}, minmax(0, 1fr))` }}>
            {selected.map((sid, idx) => {
              const c = compositeOf(sid);
              return (
                <Card key={sid} className="bg-transparent border-white/[0.08]">
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: PALETTE[idx] }} />
                      <span className="text-xs text-[var(--text-secondary)] truncate">{subjectOf(sid)}</span>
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
                    <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono">{t('compare.table.dimension')}</th>
                    {selected.map((sid, idx) => (
                      <th key={sid} className="px-3 py-3 text-center font-mono">
                        <span className="flex items-center justify-center gap-2">
                          <span className="w-2 h-2 rounded-full" style={{ background: PALETTE[idx] }} />
                          <span className="text-[var(--text-secondary)]">{subjectOf(sid).split(' ')[0]}</span>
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
