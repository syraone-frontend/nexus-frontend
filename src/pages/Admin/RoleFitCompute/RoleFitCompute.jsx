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

const FIT_BAND_COLORS = {
  'Strong Fit': 'bg-emerald-400/10 text-emerald-400 border-emerald-400/20',
  'Good Fit': 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20',
  'Conditional Fit': 'bg-amber-400/10 text-amber-400 border-amber-400/20',
  'Weak Fit': 'bg-rose-400/10 text-rose-400 border-rose-400/20',
};

function FitBadge({ band, t }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${FIT_BAND_COLORS[band] || 'bg-transparent text-[var(--text-muted)] border-[var(--divider)]'}`}>
      {fitBandLabel(t, band)}
    </span>
  );
}

function Stat({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-[var(--text-faint)]">{label}</span>
      <span className="text-sm text-[var(--text-secondary)]">{children}</span>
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
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9672;</span>
            {t('roleFitCompute.params.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="rf-session" className="text-[var(--text-muted)]">{t('roleFitCompute.params.sessionIdLabel')}</Label>
              <Input
                id="rf-session"
                placeholder={t('roleFitCompute.params.sessionIdPlaceholder')}
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[var(--text-muted)]">{t('roleFitCompute.params.assessmentLabel')}</Label>
              {blueprints.length > 0 ? (
                <Select value={selectedBlueprint} onValueChange={setSelectedBlueprint}>
                  <SelectTrigger className="bg-transparent border-[var(--divider)]">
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
                  className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
                />
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              onClick={handleCompute}
              disabled={computing || !sessionId.trim() || !selectedBlueprint.trim()}
              className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400"
            >
              {computing ? t('roleFitCompute.params.computing') : t('roleFitCompute.params.compute')}
            </Button>
          </div>

          {error && (
            <div className="rounded-md bg-rose-400/10 border border-rose-400/20 p-3 text-sm text-rose-400">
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
            <Card className="bg-transparent border-[var(--divider)]">
              <CardContent className="pt-6 text-center space-y-3">
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider">{t('w3Scoring.roleFit.band')}</p>
                <FitBadge band={result.fit_band} t={t} />
                <p className="text-xs text-[var(--text-mute2)]">{t('w3Scoring.roleFit.noOverall')}</p>
              </CardContent>
            </Card>

            <Card className="bg-transparent border-[var(--divider)]">
              <CardContent className="pt-6 space-y-3">
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider">{t('roleFitCompute.overall.detailsHeading')}</p>
                <Stat label={t('w3Scoring.roleFit.confidence')}>{confidenceLabel(t, result.confidence)}</Stat>
                <Stat label={t('w3Scoring.roleFit.governance')}>{roleFitGovernanceLabel(t, result.governance_state)}</Stat>
                <Stat label={t('w3Scoring.roleFit.coverage')}>
                  {typeof result.coverage_ratio === 'number' ? `${Math.round(result.coverage_ratio * 100)}%` : '—'}
                </Stat>
                <Stat label={t('w3Scoring.roleFit.aboveTarget')}>{result.dimensions_above_target ?? '—'}</Stat>
                <Stat label={t('w3Scoring.roleFit.belowTarget')}>{result.dimensions_below_target ?? '—'}</Stat>
                <Stat label={t('w3Scoring.roleFit.blueprintVersion')}><bdi className="font-mono text-xs">{result.blueprint_version || '—'}</bdi></Stat>
              </CardContent>
            </Card>
          </div>

          {Array.isArray(result.dimension_fits) && result.dimension_fits.length > 0 && (
            <Card className="bg-transparent border-[var(--divider)]">
              <CardHeader className="border-b border-[var(--divider)]">
                <CardTitle className="text-[var(--text-primary)] text-base">{t('roleFitCompute.perDimension.heading')}</CardTitle>
              </CardHeader>
              <CardContent className="pt-6 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-[var(--text-faint)] border-b border-[var(--divider)]">
                      <th className="text-start py-2 pe-3">{t('w3Scoring.roleFit.dimension')}</th>
                      <th className="text-end py-2 pe-3">{t('w3Scoring.roleFit.person')}</th>
                      <th className="text-end py-2 pe-3">{t('w3Scoring.roleFit.target')}</th>
                      <th className="text-end py-2 pe-3">{t('w3Scoring.roleFit.gap')}</th>
                      <th className="text-end py-2">{t('w3Scoring.roleFit.weight')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.dimension_fits.map((d) => (
                      <tr key={d.id || d.dimension_id} className="border-b border-[var(--divider)]">
                        <td className="py-2 pe-3"><bdi className="font-mono text-xs">{d.dimension_id}</bdi></td>
                        <td className="py-2 pe-3 text-end font-mono">{fmtNum(d.person_score, 1)}</td>
                        <td className="py-2 pe-3 text-end font-mono">{fmtNum(d.target_score, 1)}</td>
                        <td className={`py-2 pe-3 text-end font-mono ${d.gap < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{fmtNum(d.gap, 2)}</td>
                        <td className="py-2 text-end font-mono">{fmtNum(d.weight, 2)}</td>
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
