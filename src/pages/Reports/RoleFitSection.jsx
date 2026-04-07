/**
 * RoleFitSection.jsx
 * Displays role-fit results: overall fit score, fit band, confidence,
 * per-dimension fit bars (person vs target), and above/below target counts.
 *
 * Can be used standalone at /role-fit/:sessionId/:blueprintId
 * or embedded as a section in the ReportViewer.
 */

import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/services/api';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

// ── Fit band color mapping ──────────────────────────────────────────────────

const FIT_BAND_STYLES = {
  'Strong Fit': 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300',
  'Good Fit': 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
  'Conditional Fit': 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300',
  'Weak Fit': 'bg-rose-100 text-rose-700 dark:bg-rose-900 dark:text-rose-300',
};

const CONFIDENCE_STYLES = {
  High: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300',
  Moderate: 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300',
  Low: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
};

// ── Dimension fit bar ───────────────────────────────────────────────────────

function DimensionFitBar({ dim }) {
  const fitPercent = Math.round(dim.fit_value * 100);
  const gapSign = dim.gap > 0 ? '+' : '';
  const gapColor = dim.gap > 0
    ? 'text-emerald-600 dark:text-emerald-400'
    : dim.gap < 0
    ? 'text-rose-600 dark:text-rose-400'
    : 'text-muted-foreground';

  // Bar color based on fit value
  const barColor = dim.fit_value >= 0.85
    ? 'bg-emerald-500'
    : dim.fit_value >= 0.75
    ? 'bg-blue-500'
    : dim.fit_value >= 0.60
    ? 'bg-amber-500'
    : 'bg-rose-500';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono font-medium text-foreground">{dim.dimension_id}</span>
        <div className="flex items-center gap-3">
          <span className="tabular-nums text-muted-foreground">
            {dim.person_score.toFixed(2)} / {dim.target_score.toFixed(2)}
          </span>
          <span className={`tabular-nums font-medium ${gapColor}`}>
            {gapSign}{dim.gap.toFixed(2)}
          </span>
          <span className="w-10 text-right tabular-nums font-semibold text-foreground">
            {fitPercent}%
          </span>
        </div>
      </div>
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`absolute inset-y-0 left-0 rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${fitPercent}%` }}
        />
      </div>
    </div>
  );
}

// ── Main component ──────────────────────────────────────────────────────────

export default function RoleFitSection({ data: externalData }) {
  const { sessionId, blueprintId } = useParams();
  const navigate = useNavigate();

  const [fitData, setFitData] = useState(externalData || null);
  const [loading, setLoading] = useState(!externalData);
  const [error, setError] = useState('');

  const isStandalone = !externalData;

  useEffect(() => {
    if (externalData) {
      setFitData(externalData);
      return;
    }
    if (!sessionId || !blueprintId) return;

    let cancelled = false;
    setLoading(true);
    setError('');

    api
      .get(`/role-fit/${sessionId}/${blueprintId}`)
      .then((res) => {
        if (!cancelled) setFitData(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err.response?.data?.detail ||
              err.message ||
              'Failed to load role-fit results.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionId, blueprintId, externalData]);

  // ── Loading state ──
  if (loading) {
    return (
      <div className="flex min-h-[30vh] flex-col items-center justify-center gap-3 text-muted-foreground">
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
        <span className="text-sm">Loading role-fit results...</span>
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
        {isStandalone && (
          <Button variant="outline" onClick={() => navigate('/reports')}>
            Back to Reports
          </Button>
        )}
      </div>
    );
  }

  if (!fitData) return null;

  const fitPercent = fitData.overall_fit_score != null
    ? Math.round(fitData.overall_fit_score * 100)
    : null;

  const bandStyle = FIT_BAND_STYLES[fitData.fit_band] || 'bg-slate-100 text-slate-600';
  const confStyle = CONFIDENCE_STYLES[fitData.confidence] || CONFIDENCE_STYLES.Low;

  const dimensions = fitData.dimension_fits || [];
  const sortedDimensions = [...dimensions].sort((a, b) => b.fit_value - a.fit_value);

  return (
    <div className="space-y-6">
      {/* Back nav for standalone */}
      {isStandalone && (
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
      )}

      {/* ── Overall Fit Score Card ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
              Overall Fit Score
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-5xl font-extrabold tabular-nums text-foreground">
                {fitPercent != null ? fitPercent : '--'}
              </span>
              <span className="text-lg text-muted-foreground">/ 100</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
              Fit Band
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <span className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-sm font-semibold ${bandStyle}`}>
              {fitData.fit_band || '--'}
            </span>
            <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${confStyle}`}>
              {fitData.confidence} Confidence
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
              Target Comparison
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-3xl font-bold tabular-nums text-emerald-600">
                  {fitData.dimensions_above_target}
                </span>
                <p className="text-xs text-muted-foreground">Above target</p>
              </div>
              <div>
                <span className="text-3xl font-bold tabular-nums text-rose-600">
                  {fitData.dimensions_below_target}
                </span>
                <p className="text-xs text-muted-foreground">Below target</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Blueprint metadata ── */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span className="font-mono">Blueprint v{fitData.blueprint_version}</span>
        <Separator orientation="vertical" className="h-4" />
        <span>
          {fitData.computed_at
            ? new Date(fitData.computed_at).toLocaleString()
            : '--'}
        </span>
        {fitData.governance_state && fitData.governance_state !== 'VISIBLE' && (
          <>
            <Separator orientation="vertical" className="h-4" />
            <Badge variant="outline" className="text-amber-600 border-amber-300">
              {fitData.governance_state}
            </Badge>
          </>
        )}
      </div>

      <Separator />

      {/* ── Per-dimension fit bars ── */}
      <div>
        <div className="mb-4 flex items-center gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Dimension Fit Details
          </h2>
          <div className="h-px flex-1 bg-border" />
        </div>

        {sortedDimensions.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">
            No dimension fit data available.
          </p>
        ) : (
          <Card>
            <CardContent className="space-y-4 pt-5">
              {/* Legend */}
              <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
                <span>Dimension</span>
                <span className="ml-auto">Person / Target</span>
                <span>Gap</span>
                <span className="w-10 text-right">Fit</span>
              </div>
              <Separator />
              {sortedDimensions.map((dim) => (
                <DimensionFitBar key={dim.dimension_id} dim={dim} />
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
