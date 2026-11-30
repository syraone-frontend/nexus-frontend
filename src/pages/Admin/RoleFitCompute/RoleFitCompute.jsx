import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { computeRoleFit } from '@/api/scoring';
import { fitBandLabel, confidenceLabel, fmtNum, roleFitGovernanceLabel } from '@/components/scoring/scoringLabels';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import { ManualOverrideBanner } from '@/components/ManualOverrideBanner';
import * as sy from '../common/syStyles';

// Fit band is a candidate result: neutral confidence scale, never red/green.
const FIT_BAND_COLORS = {
  'Strong Fit': 'confHigh',
  'Good Fit': 'confMid',
  'Conditional Fit': 'confMid',
  'Weak Fit': 'confLow',
};

function FitBadge({ band, t }) {
  return (
    <span className={sy.STATUS}>
      <span aria-hidden className={sy.DOT} style={sy.dot(FIT_BAND_COLORS[band] || 'faint')} />
      {fitBandLabel(t, band)}
    </span>
  );
}

function Stat({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs rtl:text-[13px] text-[var(--sy-muted)]">{label}</span>
      <span className="text-sm text-[var(--sy-text)] tabular-nums">{children}</span>
    </div>
  );
}

export default function RoleFitCompute() {
  const { t } = useTranslation('admin');
  const [sessionId, setSessionId] = useState('');
  const [blueprints, setBlueprints] = useState([]);
  const [selectedBlueprint, setSelectedBlueprint] = useState('');
  const [computing, setComputing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [loadingBp, setLoadingBp] = useState(true);

  useEffect(() => {
    async function loadBlueprints() {
      try {
        const res = await api.get('/blueprints', { params: { status: 'validated' } });
        let bps = res.data || [];
        // Also fetch approved blueprints as fallback
        if (bps.length === 0) {
          const res2 = await api.get('/blueprints');
          bps = res2.data || [];
        }
        setBlueprints(bps);
      } catch {
        // Silently fail — user can still type blueprint ID
      } finally {
        setLoadingBp(false);
      }
    }
    loadBlueprints();
  }, []);

  const handleCompute = async () => {
    const sid = sessionId.trim();
    const bid = selectedBlueprint.trim();
    if (!sid || !bid) return;
    setComputing(true);
    setError('');
    setResult(null);
    try {
      setResult(await computeRoleFit(sid, bid));
    } catch (err) {
      setError(translateError(err));
    } finally {
      setComputing(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <ManualOverrideBanner engine="rolefit" />
      <PageHeader title={t('roleFitCompute.title')} subtitle={t('roleFitCompute.subtitle')} glowColor="cyan" />

      {/* Input Card */}
      <Card className={sy.CARD}>
        <CardHeader className="border-b border-[color:var(--sy-line)]">
          <CardTitle className={`${sy.CARD_TITLE} flex items-center gap-2`}>
            <span className="text-[var(--sy-muted)]">◈</span>
            {t('roleFitCompute.params.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="rf-session" className={sy.LABEL}>{t('roleFitCompute.params.sessionIdLabel')}</Label>
              <Input
                id="rf-session"
                placeholder={t('roleFitCompute.params.sessionIdPlaceholder')}
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                className={sy.INPUT_UI}
              />
            </div>
            <div className="space-y-1.5">
              <Label className={sy.LABEL}>{t('roleFitCompute.params.assessmentLabel')}</Label>
              {blueprints.length > 0 ? (
                <Select value={selectedBlueprint} onValueChange={setSelectedBlueprint}>
                  <SelectTrigger className={`${sy.INPUT_UI} w-full`}>
                    <SelectValue placeholder={t('roleFitCompute.params.selectAssessment')}>
                      {(value) => {
                        const bp = blueprints.find((b) => String(b.id) === value);
                        return bp ? `${bp.role_title} (${bp.blueprint_code}) — ${bp.approval_status}` : value;
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {blueprints.map((bp) => (
                      <SelectItem key={bp.id} value={String(bp.id)}>
                        {bp.role_title} ({bp.blueprint_code}) — {bp.approval_status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  placeholder={loadingBp ? t('roleFitCompute.params.loadingBlueprints') : t('roleFitCompute.params.blueprintIdPlaceholder')}
                  value={selectedBlueprint}
                  onChange={(e) => setSelectedBlueprint(e.target.value)}
                  disabled={loadingBp}
                  className={sy.INPUT_UI}
                />
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              onClick={handleCompute}
              disabled={computing || !sessionId.trim() || !selectedBlueprint.trim()}
              className={sy.BTN_INK}
            >
              {computing ? t('roleFitCompute.params.computing') : t('roleFitCompute.params.compute')}
            </Button>
          </div>

          {error && (
            <div className={sy.BANNER_ERR}>
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Results: fit band, coverage and per-dimension fits. No single overall
          fit number is shown (PRD: no overall/composite score). */}
      {result && (
        <div className="space-y-6 animate-in fade-in duration-500" data-testid="role-fit-result">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className={sy.CARD}>
              <CardContent className="pt-6 text-center space-y-3">
                <p className="section-label rtl:!text-[13px]">{t('w3Scoring.roleFit.band')}</p>
                <FitBadge band={result.fit_band} t={t} />
                <p className={sy.HINT}>{t('w3Scoring.roleFit.noOverall')}</p>
              </CardContent>
            </Card>

            <Card className={sy.CARD}>
              <CardContent className="pt-6 space-y-3">
                <p className="section-label rtl:!text-[13px]">{t('roleFitCompute.overall.detailsHeading')}</p>
                <Stat label={t('w3Scoring.roleFit.confidence')}>{confidenceLabel(t, result.confidence)}</Stat>
                <Stat label={t('w3Scoring.roleFit.governance')}>{roleFitGovernanceLabel(t, result.governance_state)}</Stat>
                <Stat label={t('w3Scoring.roleFit.coverage')}>
                  {typeof result.coverage_ratio === 'number' ? `${Math.round(result.coverage_ratio * 100)}%` : '—'}
                </Stat>
                <Stat label={t('w3Scoring.roleFit.aboveTarget')}>{result.dimensions_above_target ?? '—'}</Stat>
                <Stat label={t('w3Scoring.roleFit.belowTarget')}>{result.dimensions_below_target ?? '—'}</Stat>
                <Stat label={t('w3Scoring.roleFit.blueprintVersion')}><bdi className="font-mono text-xs rtl:text-[13px]">{result.blueprint_version || '—'}</bdi></Stat>
              </CardContent>
            </Card>
          </div>

          {Array.isArray(result.dimension_fits) && result.dimension_fits.length > 0 && (
            <Card className={sy.CARD}>
              <CardHeader className="border-b border-[color:var(--sy-line)]">
                <CardTitle className={sy.CARD_TITLE}>{t('roleFitCompute.perDimension.heading')}</CardTitle>
              </CardHeader>
              <CardContent className="pt-6 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-[12px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)] border-b border-[color:var(--sy-line)]">
                      <th className="text-start py-2 pe-3">{t('w3Scoring.roleFit.dimension')}</th>
                      <th className="text-end py-2 pe-3">{t('w3Scoring.roleFit.person')}</th>
                      <th className="text-end py-2 pe-3">{t('w3Scoring.roleFit.target')}</th>
                      <th className="text-end py-2 pe-3">{t('w3Scoring.roleFit.gap')}</th>
                      <th className="text-end py-2">{t('w3Scoring.roleFit.weight')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.dimension_fits.map((d) => (
                      <tr key={d.id || d.dimension_id} className="border-b border-[color:var(--sy-line)] last:border-0 hover:bg-[var(--sy-well)]">
                        <td className="py-2 pe-3"><bdi className="font-mono text-xs rtl:text-[13px]">{d.dimension_id}</bdi></td>
                        <td className="py-2.5 pe-3 text-end tabular-nums">{fmtNum(d.person_score, 1)}</td>
                        <td className="py-2.5 pe-3 text-end tabular-nums">{fmtNum(d.target_score, 1)}</td>
                        <td className={`py-2.5 pe-3 text-end tabular-nums ${d.gap < 0 ? 'text-[var(--sy-muted)]' : 'text-[var(--sy-text)]'}`}>{fmtNum(d.gap, 2)}</td>
                        <td className="py-2.5 text-end tabular-nums">{fmtNum(d.weight, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Empty state */}
      {!result && !error && (
        <EmptyState icon="◈" title={t('roleFitCompute.empty.title')} description={t('roleFitCompute.empty.description')} />
      )}
    </div>
  );
}
