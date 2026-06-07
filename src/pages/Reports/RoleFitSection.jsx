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
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import LoadingSpinner from '@/components/common/LoadingSpinner';

// ── Fit band color mapping ──────────────────────────────────────────────────

// Backend returns space-cased English strings ("Strong Fit", "Good Fit"…).
// Map to camelCase keys for translation lookups while keeping the original
// strings as the style-map keys (style only, never displayed text).
const FIT_BAND_STYLES = {
  'Strong Fit': 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300',
  'Good Fit': 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
  'Conditional Fit': 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300',
  'Weak Fit': 'bg-rose-100 text-rose-700 dark:bg-rose-900 dark:text-rose-300',
};

const FIT_BAND_KEY = {
  'Strong Fit': 'strongFit',
  'Good Fit': 'goodFit',
  'Conditional Fit': 'conditionalFit',
  'Weak Fit': 'weakFit',
};

const CONFIDENCE_STYLES = {
  High: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300',
  Moderate: 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300',
  Low: 'bg-slate-100 text-[var(--text-muted)] dark:bg-[var(--surface-sunken)] dark:text-[var(--text-faint)]',
};

const CONFIDENCE_KEY = {
  High: 'high',
  Moderate: 'moderate',
  Low: 'low',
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
  const { t } = useTranslation('reports');
  const { sessionId, blueprintId } = useParams();
  const navigate = useNavigate();

  const [fetchedData, setFetchedData] = useState(null);
  const [loading, setLoading] = useState(!externalData);
  const [error, setError] = useState('');

  const isStandalone = !externalData;
  // When embedded, externalData is the source of truth (derived during render);
  // otherwise fall back to the standalone fetch result.
  const fitData = externalData || fetchedData;

  useEffect(() => {
    if (externalData) {
      return;
    }
    if (!sessionId || !blueprintId) return;

    let cancelled = false;
    // Reset loading/error before each fetch when sessionId/blueprintId changes;
    // intentional sync-on-dependency-change, not derivable during render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError('');

    api
      .get(`/role-fit/${sessionId}/${blueprintId}`)
      .then((res) => {
        if (!cancelled) setFetchedData(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err.response?.data?.detail ||
              err.message ||
              t('roleFit.errors.loadFailed')
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionId, blueprintId, externalData, t]);

  // ── Loading state ──
  if (loading) {
    return <LoadingSpinner text={t('roleFit.loading')} />;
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
            {t('roleFit.backToReports')}
          </Button>
        )}
      </div>
    );
  }

  if (!fitData) return null;

  const fitPercent = fitData.overall_fit_score != null
    ? Math.round(fitData.overall_fit_score * 100)
    : null;

  const bandStyle = FIT_BAND_STYLES[fitData.fit_band] || 'bg-slate-100 text-[var(--text-muted)]';
  const bandKey = FIT_BAND_KEY[fitData.fit_band];
  const bandLabel = bandKey ? t(`roleFit.fitBand.${bandKey}`) : (fitData.fit_band || t('roleFit.missingValue'));
  const confStyle = CONFIDENCE_STYLES[fitData.confidence] || CONFIDENCE_STYLES.Low;
  const confKey = CONFIDENCE_KEY[fitData.confidence] || 'low';
  const confLabel = t(`roleFit.confidence.${confKey}`, { defaultValue: fitData.confidence });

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
          {t('roleFit.allReports')}
        </button>
      )}

      {/* ── Overall Fit Score Card ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
              {t('roleFit.cards.overallFitScore')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-5xl font-extrabold tabular-nums text-foreground">
                {fitPercent != null ? fitPercent : t('roleFit.missingValue')}
              </span>
              <span className="text-lg text-muted-foreground">{t('roleFit.cards.scoreUnit')}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
              {t('roleFit.cards.fitBand')}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <span className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-sm font-semibold ${bandStyle}`}>
              {bandLabel}
            </span>
            <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${confStyle}`}>
              {t('roleFit.cards.confidenceSuffix', { level: confLabel })}
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
              {t('roleFit.cards.targetComparison')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-3xl font-bold tabular-nums text-emerald-600">
                  {fitData.dimensions_above_target}
                </span>
                <p className="text-xs text-muted-foreground">{t('roleFit.cards.aboveTarget')}</p>
              </div>
              <div>
                <span className="text-3xl font-bold tabular-nums text-rose-600">
                  {fitData.dimensions_below_target}
                </span>
                <p className="text-xs text-muted-foreground">{t('roleFit.cards.belowTarget')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Blueprint metadata ── */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span className="font-mono">{t('roleFit.metadata.blueprintVersion', { version: fitData.blueprint_version })}</span>
        <Separator orientation="vertical" className="h-4" />
        <span>
          {fitData.computed_at
            ? new Date(fitData.computed_at).toLocaleString()
            : t('roleFit.missingValue')}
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
            {t('roleFit.dimensions.heading')}
          </h2>
          <div className="h-px flex-1 bg-border" />
        </div>

        {sortedDimensions.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">
            {t('roleFit.dimensions.empty')}
          </p>
        ) : (
          <Card>
            <CardContent className="space-y-4 pt-5">
              {/* Legend */}
              <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
                <span>{t('roleFit.dimensions.legend.dimension')}</span>
                <span className="ml-auto">{t('roleFit.dimensions.legend.personTarget')}</span>
                <span>{t('roleFit.dimensions.legend.gap')}</span>
                <span className="w-10 text-right">{t('roleFit.dimensions.legend.fit')}</span>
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
