/**
 * ReportViewer.jsx
 * Unified report viewer — fetches and renders a Nexus assessment report
 * from the URL params: /reports/:sessionId/:audience
 *
 * Sections rendered from the report's available layers:
 *   Layer A — report header (title, validity, scoring version)
 *   Layer B — dimension profile grid, grouped by domain
 *   Layer C — domain narrative summaries (if present)
 *   Layer D — per-dimension facet detail tables (if present)
 *   Layer E — governance / QC panel (if present)
 *   Footer   — disclaimer list (always shown)
 */

import { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/services/api';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

import { ValidityBadge, OutputStateBadge, RQBadge } from '@/components/common/GovernanceChips';
import DimensionCard from '@/components/common/DimensionCard';
import Disclaimer from '@/components/common/Disclaimer';
import { Badge } from '@/components/ui/badge';

// ── Utilities ────────────────────────────────────────────────────────────────

/**
 * Group an array by a key-selector function, preserving insertion order.
 * Returns a Map<key, item[]>.
 */
function groupBy(arr, keyFn) {
  const map = new Map();
  for (const item of arr) {
    const k = keyFn(item) ?? 'Other';
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(item);
  }
  return map;
}

// ── Sub-sections ─────────────────────────────────────────────────────────────

/** Layer A — report identity header */
function LayerAHeader({ layerA, validityState }) {
  if (!layerA) return null;
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold leading-tight text-foreground">
          {layerA.title ?? 'Assessment Report'}
        </h1>
        {layerA.purpose && (
          <p className="max-w-prose text-sm text-muted-foreground">{layerA.purpose}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
        <ValidityBadge state={validityState ?? layerA.validity_state} />
        {layerA.scoring_version && (
          <span className="font-mono text-[11px] text-muted-foreground">
            v{layerA.scoring_version}
          </span>
        )}
      </div>
    </div>
  );
}

/** Layer B — dimension profile grouped by domain */
function LayerBProfile({ layerB, showRawScore }) {
  const dimensions = layerB?.dimensions ?? [];

  const grouped = useMemo(
    () => groupBy(dimensions, (d) => d.domain_label),
    [dimensions]
  );

  if (dimensions.length === 0) {
    return (
      <p className="text-sm text-muted-foreground italic">
        No dimension data available.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      {[...grouped.entries()].map(([domain, dims]) => (
        <section key={domain}>
          {/* Domain heading */}
          <div className="mb-4 flex items-center gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {domain}
            </h2>
            <div className="h-px flex-1 bg-border" />
          </div>

          {/* Dimension cards grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dims.map((dim) => (
              <DimensionCard
                key={dim.dimension_id}
                dimension={dim}
                showRawScore={showRawScore}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Layer C — domain narrative summaries */
function LayerCSummaries({ layerC }) {
  const summaries = layerC?.domain_summaries ?? [];

  if (summaries.length === 0) {
    return (
      <p className="text-sm text-muted-foreground italic">
        No domain summaries available.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {summaries.map((s, idx) => (
        <Card key={s.domain_label ?? idx}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              {s.domain_label ?? `Domain ${idx + 1}`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {s.summary ?? s.text ?? '—'}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** Layer D — per-dimension facet detail tables */
function LayerDFacets({ layerD }) {
  const facets = layerD?.facet_details ?? [];

  if (facets.length === 0) {
    return (
      <p className="text-sm text-muted-foreground italic">
        No facet detail available.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {facets.map((group, gIdx) => (
        <Card key={group.dimension_id ?? gIdx}>
          <CardHeader className="border-b pb-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
                {group.dimension_id}
              </span>
              <CardTitle className="text-sm">
                {group.dimension_name ?? group.name}
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="pl-5 text-xs">Facet</TableHead>
                    <TableHead className="text-xs">Score</TableHead>
                    <TableHead className="text-xs">Band</TableHead>
                    <TableHead className="text-xs">Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(group.facets ?? []).map((f, fIdx) => (
                    <TableRow key={f.facet_id ?? fIdx}>
                      <TableCell className="pl-5 font-mono text-xs font-medium">
                        {f.facet_id ?? f.name ?? `Facet ${fIdx + 1}`}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {f.raw_score != null ? f.raw_score.toFixed(2) : '—'}
                      </TableCell>
                      <TableCell className="text-xs">
                        {f.score_band ?? '—'}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {f.description ?? '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** Layer E — QC / governance panel */
function LayerEGovernance({ layerE }) {
  if (!layerE) return null;

  const { qc_flag_count = 0, output_states = {}, versions = {} } = layerE;

  const stateRows = Object.entries(output_states).sort(([a], [b]) =>
    a.localeCompare(b)
  );

  const flagColor =
    qc_flag_count === 0
      ? 'text-emerald-400'
      : qc_flag_count <= 2
      ? 'text-amber-400'
      : 'text-rose-400';

  return (
    <div className="space-y-5">
      {/* QC summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
              QC Flags
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className={`text-4xl font-extrabold tabular-nums ${flagColor}`}>
                {qc_flag_count}
              </span>
              <span className="text-sm text-muted-foreground">
                {qc_flag_count === 1 ? 'flag' : 'flags'} detected
              </span>
            </div>
          </CardContent>
        </Card>

        {Object.keys(versions).length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
                Engine Versions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1">
                {Object.entries(versions).map(([k, v]) => (
                  <li key={k} className="flex justify-between text-xs">
                    <span className="text-muted-foreground">{k}</span>
                    <span className="font-mono text-foreground">{v}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Output states table */}
      {stateRows.length > 0 && (
        <Card>
          <CardHeader className="border-b pb-3">
            <CardTitle className="text-sm">Dimension Output States</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="pl-5 text-xs">Dimension ID</TableHead>
                    <TableHead className="text-xs">Output State</TableHead>
                    <TableHead className="text-xs">RQ Level</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stateRows.map(([dimId, stateInfo]) => {
                    const state =
                      typeof stateInfo === 'string'
                        ? stateInfo
                        : stateInfo?.output_state ?? stateInfo;
                    const rq =
                      typeof stateInfo === 'object'
                        ? stateInfo?.rq_level ?? null
                        : null;
                    return (
                      <TableRow key={dimId}>
                        <TableCell className="pl-5 font-mono text-xs font-medium">
                          {dimId}
                        </TableCell>
                        <TableCell>
                          <OutputStateBadge state={state} />
                        </TableCell>
                        <TableCell>
                          {rq ? <RQBadge level={rq} /> : <span className="text-xs text-muted-foreground">—</span>}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/** Domain 6 — contextual performance indices */
function LayerDomain6({ domain6Data }) {
  if (!domain6Data || !domain6Data.scores) return null;

  const { run, scores, cai_band } = domain6Data;

  const cai = scores.find((s) => s.index_code === 'CAI');
  const dii = scores.find((s) => s.index_code === 'DII');
  const secondary = scores.filter(
    (s) => s.index_code !== 'CAI' && s.index_code !== 'DII'
  );

  const INDEX_LABELS = {
    AFI: 'Ambiguity Fit Index',
    ECFI: 'Execution-Context Fit Index',
    SII: 'Stakeholder-Influence Index',
    DDI: 'Decision Discipline Index',
    PDRI: 'Pressure Distortion Risk Index',
    ECSI: 'Ethical Constraint Stability Index',
  };

  const confidenceColor =
    run?.confidence === 'High'
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300'
      : run?.confidence === 'Moderate'
      ? 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300'
      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400';

  return (
    <div className="space-y-6">
      {/* Confidence badge */}
      <div className="flex items-center gap-3">
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${confidenceColor}`}>
          {run?.confidence ?? 'Unknown'} Confidence
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          v{run?.formula_version ?? '1.0.0'}
        </span>
      </div>

      {/* Primary indices: CAI and DII */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {cai && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
                CAI - Contextual Alignment Index
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-3">
                <span className="text-4xl font-extrabold tabular-nums text-foreground">
                  {cai.score_value != null ? cai.score_value.toFixed(1) : '--'}
                </span>
                <span className="text-sm text-muted-foreground">/100</span>
              </div>
              {cai_band && (
                <p className="mt-1 text-sm text-muted-foreground">{cai_band}</p>
              )}
            </CardContent>
          </Card>
        )}

        {dii && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
                DII - Decision Influence Index
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-3">
                <span className="text-4xl font-extrabold tabular-nums text-foreground">
                  {dii.score_value != null ? dii.score_value.toFixed(4) : '--'}
                </span>
              </div>
              {dii.governance_state !== 'VISIBLE' && (
                <p className="mt-1 text-xs text-amber-600">{dii.governance_state}</p>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Secondary indices grid */}
      {secondary.length > 0 && (
        <>
          <div className="flex items-center gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Secondary Indices
            </h2>
            <div className="h-px flex-1 bg-border" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {secondary.map((idx) => (
              <Card key={idx.index_code}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-medium">
                    <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                      {idx.index_code}
                    </span>
                    {' '}
                    <span className="text-foreground">
                      {INDEX_LABELS[idx.index_code] ?? idx.index_code}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <span className="text-2xl font-bold tabular-nums text-foreground">
                    {idx.score_value != null ? idx.score_value.toFixed(4) : '--'}
                  </span>
                  {idx.governance_state !== 'VISIBLE' && (
                    <p className="mt-1 text-xs text-amber-600">{idx.governance_state}</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ── Main ReportViewer page ────────────────────────────────────────────────────

export default function ReportViewer() {
  const { sessionId, audience } = useParams();
  const navigate = useNavigate();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showRawScore, setShowRawScore] = useState(false);
  const [domain6Data, setDomain6Data] = useState(null);

  // Derive which layers are present
  const hasB = Boolean(report?.layer_b?.dimensions?.length);
  const hasC = Boolean(report?.layer_c?.domain_summaries?.length);
  const hasD = Boolean(report?.layer_d?.facet_details?.length);
  const hasE = Boolean(report?.layer_e);
  const hasD6 = Boolean(domain6Data?.scores?.length);

  // Default tab
  const defaultTab = 'profile';

  useEffect(() => {
    if (!sessionId || !audience) return;

    let cancelled = false;
    setLoading(true);
    setError('');
    setReport(null);
    setDomain6Data(null);

    api
      .get(`/reports/session/${sessionId}/audience/${audience}`)
      .then((res) => {
        if (!cancelled) setReport(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err.response?.data?.detail ||
              err.message ||
              'Failed to load report.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // Attempt to load Domain 6 scores (may not exist)
    api
      .get(`/domain6/${sessionId}/scores`)
      .then((res) => {
        if (!cancelled) setDomain6Data(res.data);
      })
      .catch(() => {
        // Domain 6 not computed yet -- that is fine
      });

    return () => {
      cancelled = true;
    };
  }, [sessionId, audience]);

  // ── Loading state ──
  if (loading) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-muted-foreground">
        <svg
          className="size-6 animate-spin"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 3v3m0 12v3M3 12h3m12 0h3m-2.636-6.364-2.121 2.121M8.757 15.243l-2.121 2.121m0-12.728 2.121 2.121m8.486 8.486 2.121 2.121"
          />
        </svg>
        <span className="text-sm">Loading report…</span>
      </div>
    );
  }

  // ── Error state ──
  if (error) {
    return (
      <div className="max-w-xl space-y-4">
        <div className="rounded-lg border border-rose-400/20 bg-rose-400/10 p-4">
          <p className="text-sm font-medium text-rose-400">{error}</p>
        </div>
        <Button variant="outline" onClick={() => navigate('/reports')}>
          ← Back to Reports
        </Button>
      </div>
    );
  }

  if (!report) return null;

  return (
    <div className="space-y-6">
      {/* ── Back nav ── */}
      <button
        onClick={() => navigate('/reports')}
        className="group flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <svg
          className="size-3.5 transition-transform group-hover:-translate-x-0.5"
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M7.78 12.53a.75.75 0 0 1-1.06 0L2.47 8.28a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 1.06L4.81 7.25h7.44a.75.75 0 0 1 0 1.5H4.81l2.97 2.97a.75.75 0 0 1 0 1.06Z"
          />
        </svg>
        All reports
      </button>

      {/* ── Layer A header ── */}
      <LayerAHeader layerA={report.layer_a} validityState={report.validity_state} />

      {/* Audience chip */}
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1 text-xs font-medium text-white/60">
          <svg className="size-3" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12.735 14c.618 0 1.093-.561.872-1.139a6.002 6.002 0 0 0-11.215 0c-.22.578.254 1.139.872 1.139h9.47Z" />
          </svg>
          {audience}
        </span>
        <span className="font-mono text-xs text-muted-foreground">{sessionId}</span>
      </div>

      <Separator />

      {/* ── Admin raw-score toggle ── */}
      {audience === 'admin' && hasB && (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowRawScore((p) => !p)}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
              showRawScore ? 'bg-cyan-400' : 'bg-white/[0.1]'
            }`}
            role="switch"
            aria-checked={showRawScore}
            aria-label="Show raw scores"
          >
            <span
              className={`inline-block size-3.5 rounded-full bg-white shadow transition-transform ${
                showRawScore ? 'translate-x-4' : 'translate-x-0.5'
              }`}
            />
          </button>
          <span className="text-xs text-muted-foreground">Show raw scores</span>
        </div>
      )}

      {/* ── Tabbed content ── */}
      <Tabs defaultValue={defaultTab} className="space-y-6">
        <TabsList>
          {hasB && <TabsTrigger value="profile">Profile</TabsTrigger>}
          {hasC && <TabsTrigger value="context">Context</TabsTrigger>}
          {hasD && <TabsTrigger value="detail">Drill-Down</TabsTrigger>}
          {hasD6 && <TabsTrigger value="domain6">Domain 6</TabsTrigger>}
          {hasE && <TabsTrigger value="governance">Governance</TabsTrigger>}
        </TabsList>

        {hasB && (
          <TabsContent value="profile">
            <LayerBProfile layerB={report.layer_b} showRawScore={showRawScore} />
          </TabsContent>
        )}

        {hasC && (
          <TabsContent value="context">
            <LayerCSummaries layerC={report.layer_c} />
          </TabsContent>
        )}

        {hasD && (
          <TabsContent value="detail">
            <LayerDFacets layerD={report.layer_d} />
          </TabsContent>
        )}

        {hasD6 && (
          <TabsContent value="domain6">
            <LayerDomain6 domain6Data={domain6Data} />
          </TabsContent>
        )}

        {hasE && (
          <TabsContent value="governance">
            <LayerEGovernance layerE={report.layer_e} />
          </TabsContent>
        )}
      </Tabs>

      {/* ── Footer: disclaimers always visible ── */}
      <Disclaimer items={report.disclaimers} />
    </div>
  );
}
