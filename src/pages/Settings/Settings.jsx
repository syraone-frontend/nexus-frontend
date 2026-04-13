import { useState, useEffect } from 'react';
import api, { API_ROOT_URL } from '@/services/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import PageHeader from '@/components/common/PageHeader';

const ACTIVE_DOMAINS = [
  { id: 'D1', label: 'Cognitive Architecture', status: 'active' },
  { id: 'D2', label: 'Personality Architecture', status: 'active' },
  { id: 'D3', label: 'Interview', status: 'phase_2' },
  { id: 'D4', label: 'Situational Judgment', status: 'active' },
  { id: 'D5', label: 'Assessment Centre', status: 'phase_2' },
  { id: 'D6', label: 'Social & Relational Intelligence', status: 'active' },
];

const USE_CASES = [
  'selection', 'development', 'high_potential', 'succession', 'team_composition', 'coaching',
];

export default function Settings() {
  const [health, setHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState('');

  useEffect(() => {
    checkHealth();
  }, []);

  async function checkHealth() {
    setHealthLoading(true);
    setHealthError('');
    try {
      // Health endpoint is usually at the root, not under /api/v1
      const res = await api.get('/health');
      setHealth(res.data);
    } catch {
      // Try alternative path
      try {
        const res2 = await fetch(`${API_ROOT_URL}/health`);
        const data = await res2.json();
        setHealth(data);
      } catch {
        setHealthError('Could not reach health endpoint');
      }
    } finally {
      setHealthLoading(false);
    }
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader title="Platform Settings" subtitle="Platform configuration, health status, and documentation links." glowColor="amber" />

      {/* Platform Health */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)] flex flex-row items-center justify-between">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9672;</span>
            Platform Health
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={checkHealth}
            disabled={healthLoading}
            className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
          >
            {healthLoading ? 'Checking...' : 'Refresh'}
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          {healthError ? (
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.6)]" />
              <span className="text-sm text-rose-400">{healthError}</span>
            </div>
          ) : healthLoading ? (
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-amber-400 animate-pulse" />
              <span className="text-sm text-[var(--text-faint)]">Checking platform health...</span>
            </div>
          ) : health ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">API Status</p>
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${health.status === 'healthy' || health.status === 'ok' ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]' : 'bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.6)]'}`} />
                  <span className="text-sm text-[var(--text-secondary)] capitalize">{health.status || 'Unknown'}</span>
                </div>
              </div>
              <div>
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">Database</p>
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${health.database === 'connected' || health.db_status === 'ok' ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]' : 'bg-amber-400'}`} />
                  <span className="text-sm text-[var(--text-secondary)] capitalize">{health.database || health.db_status || 'N/A'}</span>
                </div>
              </div>
              <div>
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">Version</p>
                <span className="text-sm font-mono text-[var(--text-muted)]">{health.version || health.api_version || 'V1'}</span>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* V1 Configuration */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9881;</span>
            V1 Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          {/* Active Domains */}
          <div>
            <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-3">Assessment Domains</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ACTIVE_DOMAINS.map((d) => (
                <div
                  key={d.id}
                  className={`rounded-lg border p-3 transition-all ${
                    d.status === 'active'
                      ? 'border-emerald-400/20 bg-emerald-400/5'
                      : 'border-[var(--divider)] bg-transparent opacity-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[var(--text-secondary)]">{d.id}</span>
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      d.status === 'active'
                        ? 'bg-emerald-400/10 text-emerald-400'
                        : 'bg-transparent text-[var(--text-faint)]'
                    }`}>
                      {d.status === 'active' ? 'Active' : 'Phase 2'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-faint)] mt-1">{d.label}</p>
                </div>
              ))}
            </div>
          </div>

          <Separator className="bg-transparent" />

          {/* Use Cases */}
          <div>
            <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-3">Supported Use Cases</p>
            <div className="flex flex-wrap gap-2">
              {USE_CASES.map((uc) => (
                <span
                  key={uc}
                  className="inline-flex items-center rounded-lg border border-[var(--divider)] bg-transparent px-3 py-1.5 text-xs text-[var(--text-muted)] capitalize"
                >
                  {uc.replace(/_/g, ' ')}
                </span>
              ))}
            </div>
          </div>

          <Separator className="bg-transparent" />

          {/* Governance */}
          <div>
            <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-3">Governance Rules</p>
            <div className="space-y-2">
              <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
                <span className="text-sm text-[var(--text-faint)]">Minimum Completion Ratio</span>
                <span className="text-sm font-mono text-[var(--text-muted)]">70%</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
                <span className="text-sm text-[var(--text-faint)]">Confidence Threshold</span>
                <span className="text-sm font-mono text-[var(--text-muted)]">MODERATE</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
                <span className="text-sm text-[var(--text-faint)]">Missing Value Policy</span>
                <span className="text-sm text-[var(--text-muted)]">Flag + Mean Imputation</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-sm text-[var(--text-faint)]">Output State Resolution</span>
                <span className="text-sm text-[var(--text-muted)]">4-level (FULL / CAUTION / DOWNGRADED / BLOCKED)</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Retention */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9641;</span>
            Data Retention
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
              <span className="text-sm text-[var(--text-faint)]">Assessment Data</span>
              <span className="text-sm text-[var(--text-muted)]">Retained indefinitely (V1)</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
              <span className="text-sm text-[var(--text-faint)]">Scoring Runs</span>
              <span className="text-sm text-[var(--text-muted)]">Full audit trail preserved</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
              <span className="text-sm text-[var(--text-faint)]">Reports</span>
              <span className="text-sm text-[var(--text-muted)]">Immutable once generated</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-sm text-[var(--text-faint)]">Session Tokens</span>
              <span className="text-sm text-[var(--text-muted)]">24h expiry</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* API Documentation */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9776;</span>
            API Documentation
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <p className="text-sm text-[var(--text-faint)] mb-4">
            The Nexus platform exposes a full REST API documented via OpenAPI/Swagger.
          </p>
          <div className="flex gap-3">
            <a
              href={`${API_ROOT_URL}/docs`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/20 bg-cyan-400/5 px-4 py-2.5 text-sm text-cyan-400 hover:bg-cyan-400/10 transition-colors"
            >
              Swagger UI
              <span className="text-cyan-400/50">&#8599;</span>
            </a>
            <a
              href={`${API_ROOT_URL}/redoc`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--divider)] bg-transparent px-4 py-2.5 text-sm text-[var(--text-muted)] hover:bg-transparent transition-colors"
            >
              ReDoc
              <span className="text-[var(--text-faint)]">&#8599;</span>
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
