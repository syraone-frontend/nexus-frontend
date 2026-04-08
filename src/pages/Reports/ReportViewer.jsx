/**
 * ReportViewer.jsx
 * Premium assessment report viewer — "McKinsey meets Apple Health"
 *
 * Route: /reports/:sessionId/:audience
 * API:   GET /reports/session/{sessionId}/audience/{audience}
 * PDF:   GET /reports/{reportId}/pdf
 *
 * Candidate view renders:
 *   1. Report Header (NEXUS wordmark, title, badges, PDF download)
 *   2. Profile Summary (pull-quote from summary narrative)
 *   3. Your Strengths (strength narrative cards)
 *   4. Growth Opportunities (growth_theme narrative cards)
 *   5. Score Visualization (horizontal bars grouped by domain)
 *   6. Cautions (caution narrative cards)
 *   7. What This Means (humanizing guidance)
 *   8. Disclaimers
 *   9. Audit Footer
 *
 * Admin view adds tabbed panels for Drill-Down, Governance, Domain 6.
 */

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/services/api';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import { useAuth } from '@/hooks/useAuth';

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

// ── Color constants ──────────────────────────────────────────────────────────

const GOLD = '#d4a853';
const EMERALD = '#34d399';
const AMBER = '#fbbf24';
const ROSE = '#fb7185';
const BG_DARK = '#0a0f1a';
const CARD_BG = '#111827';

// ── Utilities ────────────────────────────────────────────────────────────────

function groupBy(arr, keyFn) {
  const map = new Map();
  for (const item of arr) {
    const k = keyFn(item) ?? 'Other';
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(item);
  }
  return map;
}

function bandColor(band) {
  const b = (band ?? '').toUpperCase();
  if (b === 'HIGH') return EMERALD;
  if (b === 'MODERATE') return AMBER;
  return ROSE;
}

function bandBgClass(band) {
  const b = (band ?? '').toUpperCase();
  if (b === 'HIGH') return 'bg-emerald-400/15 text-emerald-400 border-emerald-400/30';
  if (b === 'MODERATE') return 'bg-amber-400/15 text-amber-400 border-amber-400/30';
  return 'bg-rose-400/15 text-rose-400 border-rose-400/30';
}

function bandWidthPercent(band) {
  const b = (band ?? '').toUpperCase();
  if (b === 'HIGH') return 90;
  if (b === 'MODERATE') return 55;
  if (b === 'LOW') return 25;
  return 10;
}

/** Find dimension name from layer_b by matching source_scores in a narrative block */
function findDimensionForNarrative(block, dimensions) {
  if (!block.source_scores || !dimensions) return null;
  const dimIds = Object.keys(block.source_scores);
  if (dimIds.length === 0) return null;
  const dim = dimensions.find((d) => dimIds.includes(d.dimension_id));
  return dim ?? null;
}

// ── Score Bar component ──────────────────────────────────────────────────────

function ScoreBar({ dimension, isTopSalience }) {
  const stdScore = dimension.standardized_score;
  const rawScore = dimension.raw_score;
  const color = bandColor(dimension.score_band);
  // Use actual standardized score (0-100) if available, fallback to band approximation
  const width = stdScore != null ? Math.max(2, Math.min(100, stdScore)) : bandWidthPercent(dimension.score_band);
  const displayScore = stdScore != null ? Math.round(stdScore) : null;

  return (
    <div className="group flex items-center gap-4 py-3 px-4 rounded-lg transition-colors hover:bg-white/[0.02]">
      {/* Dimension name */}
      <div className="w-44 shrink-0 flex items-center gap-2">
        {isTopSalience && (
          <svg className="size-3.5 shrink-0" viewBox="0 0 20 20" fill={GOLD} aria-label="Top salience">
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
        )}
        <span className="text-sm font-medium text-white truncate">{dimension.name}</span>
      </div>

      {/* Score number */}
      <span className="w-10 text-right font-mono text-lg font-bold" style={{ color }}>
        {displayScore ?? '--'}
      </span>

      {/* Bar */}
      <div className="flex-1 flex items-center gap-3">
        <div className="flex-1 h-3 rounded-full overflow-hidden relative" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}>
          {/* Threshold markers at 35 and 65 */}
          <div className="absolute top-0 bottom-0 w-px bg-white/10" style={{ left: '35%' }} />
          <div className="absolute top-0 bottom-0 w-px bg-white/10" style={{ left: '65%' }} />
          <div
            className="h-full rounded-full transition-all duration-700 ease-out"
            style={{ width: `${width}%`, backgroundColor: color }}
          />
        </div>

        {/* Score band label */}
        <span className="text-xs font-semibold w-20 text-right" style={{ color }}>
          {dimension.score_band ?? '--'}
        </span>
      </div>

      {/* Confidence chip */}
      <span
        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${bandBgClass(dimension.confidence_band)}`}
      >
        {dimension.confidence_band ?? '--'}
      </span>
    </div>
  );
}

// ── Section: Report Header ───────────────────────────────────────────────────

function ReportHeader({ layerA, reportId, onDownloadPdf }) {
  if (!layerA) return null;

  const validityColor = (() => {
    const s = (layerA.validity_state ?? '').toUpperCase();
    if (s === 'VALID') return EMERALD;
    if (s.includes('LIMIT') || s.includes('PASS')) return AMBER;
    return ROSE;
  })();

  return (
    <header className="relative overflow-hidden rounded-2xl border border-white/[0.06] p-8 md:p-10" style={{ backgroundColor: CARD_BG }}>
      {/* Subtle gold gradient overlay */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#d4a853]/[0.04] via-transparent to-transparent" />

      <div className="relative flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="space-y-4">
          {/* NEXUS wordmark */}
          <span
            className="text-xs font-bold uppercase tracking-[0.35em]"
            style={{ color: GOLD }}
          >
            NEXUS
          </span>

          {/* Title */}
          <h1 className="text-2xl md:text-3xl font-bold leading-tight text-white">
            {layerA.title ?? 'Assessment Report'}
          </h1>

          {/* Purpose */}
          {layerA.purpose && (
            <p className="max-w-lg text-sm leading-relaxed text-slate-400">
              {layerA.purpose}
            </p>
          )}

          {/* Badges row */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {/* Use case pill */}
            <span
              className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold border"
              style={{ borderColor: `${GOLD}40`, color: GOLD, backgroundColor: `${GOLD}15` }}
            >
              {layerA.purpose ?? 'Assessment'}
            </span>

            {/* Validity badge */}
            <span
              className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold border"
              style={{ borderColor: `${validityColor}40`, color: validityColor, backgroundColor: `${validityColor}15` }}
            >
              {layerA.validity_state ?? 'Unknown'}
            </span>

            {/* Date */}
            <span className="text-xs text-slate-500 font-mono">
              {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
            </span>
          </div>
        </div>

        {/* PDF Download button */}
        {reportId && (
          <Button
            onClick={onDownloadPdf}
            className="shrink-0 gap-2 rounded-lg border-none px-5 py-2.5 text-sm font-semibold text-black transition-all hover:brightness-110"
            style={{ backgroundColor: GOLD }}
          >
            <svg className="size-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
              <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
            </svg>
            Download PDF
          </Button>
        )}
      </div>
    </header>
  );
}

// ── Section: Profile Summary ─────────────────────────────────────────────────

function ProfileSummary({ narrativeBlocks }) {
  const summary = (narrativeBlocks ?? []).find((b) => b.type === 'summary');
  const text = summary?.text ?? 'Your assessment results are presented below.';

  return (
    <section className="my-10">
      <div
        className="rounded-xl p-6 md:p-8 border-l-4"
        style={{
          backgroundColor: `${CARD_BG}`,
          borderLeftColor: '#3b82f6',
          borderTop: '1px solid rgba(255,255,255,0.04)',
          borderRight: '1px solid rgba(255,255,255,0.04)',
          borderBottom: '1px solid rgba(255,255,255,0.04)',
        }}
      >
        <p className="text-lg md:text-xl leading-relaxed text-slate-200 font-light italic">
          &ldquo;{text}&rdquo;
        </p>
      </div>
    </section>
  );
}

// ── Section: Strengths ───────────────────────────────────────────────────────

function StrengthsSection({ narrativeBlocks, dimensions }) {
  const strengths = (narrativeBlocks ?? []).filter((b) => b.type === 'strength');
  if (strengths.length === 0) return null;

  return (
    <section className="space-y-5">
      <SectionHeading title="Your Strengths" icon="sparkle" />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {strengths.map((block, idx) => {
          const dim = findDimensionForNarrative(block, dimensions);
          return (
            <div
              key={block.narrative_id ?? idx}
              className="rounded-xl p-6 border-l-4 transition-all hover:shadow-lg hover:shadow-emerald-500/5"
              style={{
                backgroundColor: CARD_BG,
                borderLeftColor: EMERALD,
                border: '1px solid rgba(255,255,255,0.06)',
                borderLeft: `4px solid ${EMERALD}`,
              }}
            >
              {dim && (
                <h4 className="text-sm font-bold uppercase tracking-wider mb-3" style={{ color: GOLD }}>
                  {dim.name}
                </h4>
              )}
              <p className="text-sm leading-relaxed text-slate-300 mb-4">
                {block.text}
              </p>
              {dim?.score_band && (
                <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${bandBgClass(dim.score_band)}`}>
                  {dim.score_band}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ── Section: Growth Opportunities ────────────────────────────────────────────

function GrowthSection({ narrativeBlocks, dimensions }) {
  const growthThemes = (narrativeBlocks ?? []).filter((b) => b.type === 'growth_theme');
  if (growthThemes.length === 0) return null;

  return (
    <section className="space-y-5">
      <SectionHeading title="Growth Opportunities" icon="growth" />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {growthThemes.map((block, idx) => {
          const dim = findDimensionForNarrative(block, dimensions);
          return (
            <div
              key={block.narrative_id ?? idx}
              className="rounded-xl p-6 border-l-4 transition-all hover:shadow-lg hover:shadow-amber-500/5"
              style={{
                backgroundColor: CARD_BG,
                borderLeftColor: AMBER,
                border: '1px solid rgba(255,255,255,0.06)',
                borderLeft: `4px solid ${AMBER}`,
              }}
            >
              {dim && (
                <h4 className="text-sm font-bold uppercase tracking-wider mb-3" style={{ color: GOLD }}>
                  {dim.name}
                </h4>
              )}
              <p className="text-sm leading-relaxed text-slate-300 mb-4">
                {block.text}
              </p>
              {dim?.score_band && (
                <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${bandBgClass(dim.score_band)}`}>
                  {dim.score_band}
                </span>
              )}
              {dim?.description && (
                <div className="mt-4 pt-4 border-t border-white/[0.06]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    Development Tip
                  </p>
                  <p className="text-xs leading-relaxed text-slate-400">
                    {dim.description}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ── Section: Score Visualization ─────────────────────────────────────────────

function ScoreVisualization({ layerB, salienceScores }) {
  const dimensions = layerB?.dimensions ?? [];
  const grouped = useMemo(() => groupBy(dimensions, (d) => d.domain_label), [dimensions]);

  const topSalienceIds = useMemo(() => {
    if (!salienceScores) return new Set();
    const entries = Object.entries(salienceScores);
    entries.sort((a, b) => a[1] - b[1]);
    return new Set(entries.slice(0, 5).map(([id]) => id));
  }, [salienceScores]);

  if (dimensions.length === 0) return null;

  return (
    <section className="space-y-6">
      <SectionHeading title="Dimension Scores" icon="chart" />

      <div className="space-y-8">
        {[...grouped.entries()].map(([domain, dims]) => (
          <div key={domain}>
            {/* Domain header */}
            <div className="flex items-center gap-3 mb-3 px-4">
              <div className="w-1 h-4 rounded-full" style={{ backgroundColor: GOLD }} />
              <h3
                className="text-xs font-bold uppercase tracking-[0.2em]"
                style={{ color: GOLD }}
              >
                {domain}
              </h3>
              <div className="h-px flex-1 bg-white/[0.06]" />
            </div>

            {/* Score bars */}
            <div
              className="rounded-xl overflow-hidden divide-y divide-white/[0.04]"
              style={{ backgroundColor: CARD_BG }}
            >
              {dims.map((dim) => (
                <ScoreBar
                  key={dim.dimension_id}
                  dimension={dim}
                  isTopSalience={topSalienceIds.has(dim.dimension_id)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-5 px-4 pt-2">
        <div className="flex items-center gap-1.5">
          <div className="size-2.5 rounded-full" style={{ backgroundColor: EMERALD }} />
          <span className="text-[11px] text-slate-500">High</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="size-2.5 rounded-full" style={{ backgroundColor: AMBER }} />
          <span className="text-[11px] text-slate-500">Moderate</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="size-2.5 rounded-full" style={{ backgroundColor: ROSE }} />
          <span className="text-[11px] text-slate-500">Low</span>
        </div>
        <div className="flex items-center gap-1.5">
          <svg className="size-3" viewBox="0 0 20 20" fill={GOLD} aria-hidden="true">
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
          <span className="text-[11px] text-slate-500">Top 5 Salience</span>
        </div>
      </div>
    </section>
  );
}

// ── Section: Cautions ────────────────────────────────────────────────────────

function CautionsSection({ narrativeBlocks }) {
  const cautions = (narrativeBlocks ?? []).filter((b) => b.type === 'caution');
  if (cautions.length === 0) return null;

  return (
    <section className="space-y-5">
      <SectionHeading title="Cautions" icon="alert" />

      <div className="space-y-3">
        {cautions.map((block, idx) => (
          <div
            key={block.narrative_id ?? idx}
            className="rounded-xl p-5 border-l-4 italic"
            style={{
              backgroundColor: CARD_BG,
              borderLeftColor: 'rgba(255,255,255,0.15)',
              border: '1px solid rgba(255,255,255,0.06)',
              borderLeft: '4px solid rgba(255,255,255,0.15)',
            }}
          >
            <p className="text-sm leading-relaxed text-slate-400">
              {block.text}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ── Section: What This Means ─────────────────────────────────────────────────

function WhatThisMeansSection() {
  return (
    <section className="space-y-5">
      <SectionHeading title="What This Means" icon="heart" />

      <div
        className="rounded-xl p-6 md:p-8 space-y-4"
        style={{
          backgroundColor: CARD_BG,
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <p className="text-sm leading-relaxed text-slate-300">
          These results reflect measured tendencies at the time of assessment.
        </p>
        <p className="text-sm leading-relaxed text-slate-300">
          A lower score doesn&rsquo;t define you — it highlights where focused effort may yield the most growth.
        </p>
        <p className="text-sm leading-relaxed text-slate-300">
          Discuss these results with your coach or manager for the best development planning.
        </p>
      </div>
    </section>
  );
}

// ── Section: Disclaimers ─────────────────────────────────────────────────────

function DisclaimerSection({ disclaimers }) {
  if (!disclaimers || disclaimers.length === 0) return null;

  return (
    <footer className="mt-12 pt-8 border-t border-white/[0.06]">
      <p
        className="text-[10px] font-bold uppercase tracking-[0.25em] mb-4"
        style={{ color: 'rgba(255,255,255,0.2)' }}
      >
        Disclaimers
      </p>
      <ul className="space-y-2">
        {disclaimers.map((item, idx) => (
          <li key={idx} className="text-[11px] leading-relaxed text-slate-500">
            {item}
          </li>
        ))}
      </ul>
    </footer>
  );
}

// ── Section: Audit Footer ────────────────────────────────────────────────────

function AuditFooter({ report }) {
  const layerA = report?.layer_a ?? {};
  return (
    <div className="mt-6 pb-8 flex flex-wrap items-center gap-x-6 gap-y-1">
      {layerA.scoring_version && (
        <span className="font-mono text-[10px] text-slate-600">
          Scoring: v{layerA.scoring_version}
        </span>
      )}
      {(report?.reporting_policy_version || layerA.reporting_policy_version) && (
        <span className="font-mono text-[10px] text-slate-600">
          Policy: {report.reporting_policy_version ?? layerA.reporting_policy_version}
        </span>
      )}
      <span className="font-mono text-[10px] text-slate-600">
        Generated: {new Date().toISOString().split('T')[0]}
      </span>
      {(report?.release_decision || layerA.release_decision) && (
        <span className="font-mono text-[10px] text-slate-600">
          Release: {report.release_decision ?? layerA.release_decision}
        </span>
      )}
    </div>
  );
}

// ── Section heading helper ───────────────────────────────────────────────────

function SectionHeading({ title, icon }) {
  const icons = {
    sparkle: (
      <svg className="size-5" viewBox="0 0 20 20" fill={GOLD} aria-hidden="true">
        <path fillRule="evenodd" d="M5 2a1 1 0 0 1 1 1v1h1a1 1 0 0 1 0 2H6v1a1 1 0 0 1-2 0V6H3a1 1 0 0 1 0-2h1V3a1 1 0 0 1 1-1Zm0 10a1 1 0 0 1 1 1v1h1a1 1 0 1 1 0 2H6v1a1 1 0 1 1-2 0v-1H3a1 1 0 1 1 0-2h1v-1a1 1 0 0 1 1-1Zm7-10a1 1 0 0 1 .967.744L14.146 7h4.104a1 1 0 1 1 0 2h-4.104l-1.18 4.256a1 1 0 0 1-1.932 0L9.854 9H5.75a1 1 0 0 1 0-2h4.104l1.18-4.256A1 1 0 0 1 12 2Z" clipRule="evenodd" />
      </svg>
    ),
    growth: (
      <svg className="size-5" viewBox="0 0 20 20" fill={GOLD} aria-hidden="true">
        <path fillRule="evenodd" d="M12.577 4.878a.75.75 0 0 1 .919-.53l4.78 1.281a.75.75 0 0 1 .531.919l-1.281 4.78a.75.75 0 0 1-1.449-.388l.81-3.022a19.407 19.407 0 0 1-5.594 5.203c-2.127 1.384-4.549 2.164-6.904 2.12a.75.75 0 1 1 .03-1.5c2.01.038 4.132-.64 6.053-1.89a17.906 17.906 0 0 0 5.142-4.778l-3.018.81a.75.75 0 0 1-.388-1.45l.369-.098Z" clipRule="evenodd" />
      </svg>
    ),
    chart: (
      <svg className="size-5" viewBox="0 0 20 20" fill={GOLD} aria-hidden="true">
        <path d="M15.5 2A1.5 1.5 0 0 0 14 3.5v13a1.5 1.5 0 0 0 1.5 1.5h1A1.5 1.5 0 0 0 18 16.5v-13A1.5 1.5 0 0 0 16.5 2h-1ZM9.5 6A1.5 1.5 0 0 0 8 7.5v9A1.5 1.5 0 0 0 9.5 18h1a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 10.5 6h-1ZM3.5 10A1.5 1.5 0 0 0 2 11.5v5A1.5 1.5 0 0 0 3.5 18h1A1.5 1.5 0 0 0 6 16.5v-5A1.5 1.5 0 0 0 4.5 10h-1Z" />
      </svg>
    ),
    alert: (
      <svg className="size-5" viewBox="0 0 20 20" fill="rgb(148,163,184)" aria-hidden="true">
        <path fillRule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clipRule="evenodd" />
      </svg>
    ),
    heart: (
      <svg className="size-5" viewBox="0 0 20 20" fill={GOLD} aria-hidden="true">
        <path d="m9.653 16.915-.005-.003-.019-.01a20.759 20.759 0 0 1-1.162-.682 22.045 22.045 0 0 1-2.582-1.9C4.045 12.733 2 10.352 2 7.5a4.5 4.5 0 0 1 8-2.828A4.5 4.5 0 0 1 18 7.5c0 2.852-2.044 5.233-3.885 6.82a22.049 22.049 0 0 1-3.744 2.582l-.019.01-.005.003h-.002a.739.739 0 0 1-.69.001l-.002-.001Z" />
      </svg>
    ),
  };

  return (
    <div className="flex items-center gap-3">
      {icons[icon] ?? null}
      <h2 className="text-lg font-bold text-white">{title}</h2>
      <div className="h-px flex-1 bg-white/[0.06]" />
    </div>
  );
}

// ── Admin: Drill-Down Tab ────────────────────────────────────────────────────

function DrillDownTab({ layerD }) {
  const facets = layerD?.facet_details ?? [];
  if (facets.length === 0) return <p className="text-sm text-slate-500 italic">No facet detail available.</p>;

  return (
    <div className="space-y-6">
      {facets.map((group, gIdx) => (
        <Card key={group.dimension_id ?? gIdx} className="border-white/[0.06]" style={{ backgroundColor: CARD_BG }}>
          <CardHeader className="border-b border-white/[0.06] pb-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] font-semibold tracking-widest uppercase" style={{ color: GOLD }}>
                {group.dimension_id}
              </span>
              <CardTitle className="text-sm" style={{ color: GOLD }}>
                {group.dimension_name ?? group.name}
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/[0.06]">
                    <TableHead className="pl-5 text-xs text-slate-400">Facet</TableHead>
                    <TableHead className="text-xs text-slate-400">Score</TableHead>
                    <TableHead className="text-xs text-slate-400">Band</TableHead>
                    <TableHead className="text-xs text-slate-400">Item Count</TableHead>
                    <TableHead className="text-xs text-slate-400">MV Flag</TableHead>
                    <TableHead className="text-xs text-slate-400">RQ Level</TableHead>
                    <TableHead className="text-xs text-slate-400">Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(Array.isArray(group.facets)
                    ? group.facets
                    : Object.entries(group.facets || {}).map(([id, score]) => ({ facet_id: id, raw_score: score }))
                  ).map((f, fIdx) => (
                    <TableRow key={f.facet_id ?? fIdx} className="border-white/[0.04]">
                      <TableCell className="pl-5 font-mono text-xs font-medium text-white">
                        {f.facet_id ?? f.name ?? `Facet ${fIdx + 1}`}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums text-white">
                        {f.raw_score != null ? Number(f.raw_score).toFixed(2) : '--'}
                      </TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${bandBgClass(f.score_band)}`}>
                          {f.score_band ?? '--'}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs tabular-nums text-slate-400">
                        {f.item_count ?? '--'}
                      </TableCell>
                      <TableCell className="text-xs text-slate-400">
                        {f.mv_flag ?? '--'}
                      </TableCell>
                      <TableCell>
                        {f.rq_level ? <RQBadge level={f.rq_level} /> : <span className="text-xs text-slate-500">--</span>}
                      </TableCell>
                      <TableCell className="text-xs text-slate-400 max-w-xs truncate">
                        {f.description ?? '--'}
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

// ── Admin: Governance Tab ────────────────────────────────────────────────────

function GovernanceTab({ layerE, visibilityLedger }) {
  const { qc_flag_count = 0, output_states = {} } = layerE ?? {};
  const stateRows = Object.entries(output_states).sort(([a], [b]) => a.localeCompare(b));

  const flagColor =
    qc_flag_count === 0 ? EMERALD : qc_flag_count <= 2 ? AMBER : ROSE;

  return (
    <div className="space-y-6">
      {/* QC flag count */}
      <div className="rounded-xl p-6" style={{ backgroundColor: CARD_BG, border: '1px solid rgba(255,255,255,0.06)' }}>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-2">QC Flags</p>
        <div className="flex items-baseline gap-2">
          <span className="text-4xl font-extrabold tabular-nums" style={{ color: flagColor }}>
            {qc_flag_count}
          </span>
          <span className="text-sm text-slate-500">{qc_flag_count === 1 ? 'flag' : 'flags'} detected</span>
        </div>
      </div>

      {/* Output states */}
      {stateRows.length > 0 && (
        <Card className="border-white/[0.06]" style={{ backgroundColor: CARD_BG }}>
          <CardHeader className="border-b border-white/[0.06] pb-3">
            <CardTitle className="text-sm" style={{ color: GOLD }}>Dimension Output States</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/[0.06]">
                    <TableHead className="pl-5 text-xs text-slate-400">Dimension ID</TableHead>
                    <TableHead className="text-xs text-slate-400">Output State</TableHead>
                    <TableHead className="text-xs text-slate-400">RQ Level</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stateRows.map(([dimId, stateInfo]) => {
                    const state = typeof stateInfo === 'string' ? stateInfo : stateInfo?.output_state ?? stateInfo;
                    const rq = typeof stateInfo === 'object' ? stateInfo?.rq_level ?? null : null;
                    return (
                      <TableRow key={dimId} className="border-white/[0.04]">
                        <TableCell className="pl-5 font-mono text-xs font-medium text-white">{dimId}</TableCell>
                        <TableCell><OutputStateBadge state={state} /></TableCell>
                        <TableCell>{rq ? <RQBadge level={rq} /> : <span className="text-xs text-slate-500">--</span>}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Visibility ledger */}
      {visibilityLedger && visibilityLedger.length > 0 && (
        <Card className="border-white/[0.06]" style={{ backgroundColor: CARD_BG }}>
          <CardHeader className="border-b border-white/[0.06] pb-3">
            <CardTitle className="text-sm" style={{ color: GOLD }}>Visibility Ledger</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/[0.06]">
                    <TableHead className="pl-5 text-xs text-slate-400">Dimension</TableHead>
                    <TableHead className="text-xs text-slate-400">Decision</TableHead>
                    <TableHead className="text-xs text-slate-400">Reason</TableHead>
                    <TableHead className="text-xs text-slate-400">Rule ID</TableHead>
                    <TableHead className="text-xs text-slate-400">Salience</TableHead>
                    <TableHead className="text-xs text-slate-400">Narrative</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibilityLedger.map((entry, idx) => (
                    <TableRow key={entry.dimension_id ?? idx} className="border-white/[0.04]">
                      <TableCell className="pl-5 font-mono text-xs font-medium text-white">{entry.dimension_id}</TableCell>
                      <TableCell className="text-xs text-slate-300">{entry.decision}</TableCell>
                      <TableCell className="text-xs text-slate-400 max-w-xs truncate">{entry.reason}</TableCell>
                      <TableCell className="font-mono text-[10px] text-slate-500">{entry.rule_id ?? '--'}</TableCell>
                      <TableCell className="text-xs tabular-nums text-slate-400">{entry.salience_rank ?? '--'}</TableCell>
                      <TableCell className="text-xs text-slate-400">{entry.narrative_included ? 'Yes' : 'No'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Admin: Domain 6 Tab ──────────────────────────────────────────────────────

function Domain6Tab({ domain6Data }) {
  if (!domain6Data || !domain6Data.scores) return <p className="text-sm text-slate-500 italic">Domain 6 not computed.</p>;

  const { run, scores, cai_band } = domain6Data;
  const cai = scores.find((s) => s.index_code === 'CAI');
  const dii = scores.find((s) => s.index_code === 'DII');
  const secondary = scores.filter((s) => s.index_code !== 'CAI' && s.index_code !== 'DII');

  const INDEX_LABELS = {
    AFI: 'Ambiguity Fit Index',
    ECFI: 'Execution-Context Fit Index',
    SII: 'Stakeholder-Influence Index',
    DDI: 'Decision Discipline Index',
    PDRI: 'Pressure Distortion Risk Index',
    ECSI: 'Ethical Constraint Stability Index',
  };

  return (
    <div className="space-y-6">
      {/* Confidence */}
      <div className="flex items-center gap-3">
        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${bandBgClass(run?.confidence ?? '')}`}>
          {run?.confidence ?? 'Unknown'} Confidence
        </span>
        <span className="font-mono text-[11px] text-slate-500">v{run?.formula_version ?? '1.0.0'}</span>
      </div>

      {/* Primary indices */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {cai && (
          <div className="rounded-xl p-6" style={{ backgroundColor: CARD_BG, border: '1px solid rgba(255,255,255,0.06)' }}>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] mb-2" style={{ color: GOLD }}>CAI - Contextual Alignment Index</p>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-extrabold tabular-nums text-white">{cai.score_value != null ? cai.score_value.toFixed(1) : '--'}</span>
              <span className="text-sm text-slate-500">/100</span>
            </div>
            {cai_band && <p className="mt-1 text-sm text-slate-400">{cai_band}</p>}
          </div>
        )}
        {dii && (
          <div className="rounded-xl p-6" style={{ backgroundColor: CARD_BG, border: '1px solid rgba(255,255,255,0.06)' }}>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] mb-2" style={{ color: GOLD }}>DII - Decision Influence Index</p>
            <span className="text-4xl font-extrabold tabular-nums text-white">{dii.score_value != null ? dii.score_value.toFixed(4) : '--'}</span>
          </div>
        )}
      </div>

      {/* Secondary */}
      {secondary.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {secondary.map((idx) => (
            <div key={idx.index_code} className="rounded-xl p-5" style={{ backgroundColor: CARD_BG, border: '1px solid rgba(255,255,255,0.06)' }}>
              <p className="font-mono text-[10px] uppercase tracking-widest text-slate-500 mb-1">{idx.index_code}</p>
              <p className="text-xs text-white mb-2">{INDEX_LABELS[idx.index_code] ?? idx.index_code}</p>
              <span className="text-2xl font-bold tabular-nums text-white">{idx.score_value != null ? idx.score_value.toFixed(4) : '--'}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main ReportViewer page ───────────────────────────────────────────────────

export default function ReportViewer() {
  const { sessionId, audience } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [domain6Data, setDomain6Data] = useState(null);
  const [adminTab, setAdminTab] = useState('drilldown');

  const isAdmin = audience === 'admin';

  // Derived data
  const dimensions = report?.layer_b?.dimensions ?? [];
  const narrativeBlocks = report?.narrative_blocks ?? [];

  const hasD = Boolean(report?.layer_d?.facet_details?.length);
  const hasE = Boolean(report?.layer_e);
  const hasD6 = Boolean(domain6Data?.scores?.length);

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
          setError(err.response?.data?.detail || err.message || 'Failed to load report.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // Attempt to load Domain 6 scores (admin only, may not exist)
    if (audience === 'admin') {
      api
        .get(`/domain6/${sessionId}/scores`)
        .then((res) => {
          if (!cancelled) setDomain6Data(res.data);
        })
        .catch(() => {});
    }

    return () => { cancelled = true; };
  }, [sessionId, audience]);

  const handleDownloadPdf = useCallback(async () => {
    if (!report?.id) return;
    try {
      const res = await api.get(`/reports/${report.id}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `nexus-report-${sessionId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      // Could add a toast here
    }
  }, [report?.id, sessionId]);

  // ── Loading ──
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: BG_DARK }}>
        <LoadingSpinner text="Preparing your report..." />
      </div>
    );
  }

  // ── Error ──
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8" style={{ backgroundColor: BG_DARK }}>
        <div className="max-w-md w-full space-y-6 text-center">
          <div className="rounded-xl border border-rose-400/20 bg-rose-400/10 p-6">
            <p className="text-sm font-medium text-rose-400">{error}</p>
          </div>
          <Button
            variant="outline"
            onClick={() => navigate('/reports')}
            className="border-white/10 text-slate-300 hover:bg-white/5"
          >
            Back to Reports
          </Button>
        </div>
      </div>
    );
  }

  if (!report) return null;

  return (
    <div className="min-h-screen" style={{ backgroundColor: BG_DARK }}>
      <div className="mx-auto max-w-4xl px-4 py-8 md:px-8 md:py-12 space-y-10">

        {/* ── Back nav ── */}
        <button
          onClick={() => navigate('/reports')}
          className="group flex items-center gap-2 text-xs text-slate-500 transition-colors hover:text-white"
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

        {/* ── 1. Report Header ── */}
        <ReportHeader
          layerA={report.layer_a}
          reportId={report.id}
          onDownloadPdf={handleDownloadPdf}
        />

        {/* ── 2. Profile Summary ── */}
        <ProfileSummary narrativeBlocks={narrativeBlocks} />

        {/* ── 3. Your Strengths ── */}
        <StrengthsSection narrativeBlocks={narrativeBlocks} dimensions={dimensions} />

        {/* ── 4. Growth Opportunities ── */}
        <GrowthSection narrativeBlocks={narrativeBlocks} dimensions={dimensions} />

        {/* ── 5. Score Visualization ── */}
        <ScoreVisualization layerB={report.layer_b} salienceScores={report.salience_scores} />

        {/* ── 6. Cautions ── */}
        <CautionsSection narrativeBlocks={narrativeBlocks} />

        {/* ── 7. What This Means ── */}
        <WhatThisMeansSection />

        {/* ── Admin Tabs ── */}
        {isAdmin && (hasD || hasE || hasD6) && (
          <section className="space-y-5 pt-4">
            <div className="flex items-center gap-3">
              <div className="w-1 h-5 rounded-full" style={{ backgroundColor: GOLD }} />
              <h2 className="text-lg font-bold text-white">Administration</h2>
              <div className="h-px flex-1 bg-white/[0.06]" />
            </div>

            <Tabs value={adminTab} onValueChange={setAdminTab} className="space-y-6">
              <TabsList className="bg-white/[0.04] border border-white/[0.06]">
                {hasD && <TabsTrigger value="drilldown">Drill-Down</TabsTrigger>}
                {hasE && <TabsTrigger value="governance">Governance</TabsTrigger>}
                {hasD6 && <TabsTrigger value="domain6">Domain 6</TabsTrigger>}
              </TabsList>

              {hasD && (
                <TabsContent value="drilldown">
                  <DrillDownTab layerD={report.layer_d} />
                </TabsContent>
              )}

              {hasE && (
                <TabsContent value="governance">
                  <GovernanceTab layerE={report.layer_e} visibilityLedger={report.visibility_ledger} />
                </TabsContent>
              )}

              {hasD6 && (
                <TabsContent value="domain6">
                  <Domain6Tab domain6Data={domain6Data} />
                </TabsContent>
              )}
            </Tabs>
          </section>
        )}

        {/* ── 8. Disclaimers ── */}
        <DisclaimerSection disclaimers={report.disclaimers} />

        {/* ── 9. Audit Footer ── */}
        <AuditFooter report={report} />
      </div>
    </div>
  );
}
