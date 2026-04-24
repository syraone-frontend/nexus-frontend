// Audit Trail browser — every mutation flows through AuditMiddleware
// and lands in the audit_events table. This page is the read-side.
import { useEffect, useMemo, useState } from 'react';
import api from '@/services/api';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const SEVERITY_COLOR = {
  info: 'text-[var(--text-faint)] bg-white/[0.03] border-white/10',
  warning: 'text-amber-400 bg-amber-400/10 border-amber-400/30',
  error: 'text-rose-400 bg-rose-400/10 border-rose-400/30',
  critical: 'text-rose-400 bg-rose-400/15 border-rose-400/50',
};

function timeAgo(ts) {
  if (!ts) return '';
  const t = new Date(ts).getTime();
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export default function AuditTrail() {
  const [events, setEvents] = useState(null);
  const [actions, setActions] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [limit] = useState(50);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [actionFilter, setActionFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [sinceHours, setSinceHours] = useState(24);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    api.get('/audit/actions?since_hours=168').then(r => setActions(r.data?.actions || [])).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    params.set('limit', limit);
    params.set('offset', offset);
    if (actionFilter) params.set('action', actionFilter);
    if (severityFilter) params.set('severity', severityFilter);
    if (sinceHours) params.set('since_hours', sinceHours);
    api.get(`/audit?${params}`)
      .then(r => {
        setEvents(r.data.events || []);
        setTotal(r.data.total || 0);
      })
      .catch(e => setError(e.response?.data?.detail || 'Could not load audit events'))
      .finally(() => setLoading(false));
  }, [actionFilter, severityFilter, sinceHours, offset, limit]);

  function resetFilters() {
    setActionFilter('');
    setSeverityFilter('');
    setSinceHours(24);
    setOffset(0);
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <PageHeader
        title="Audit Trail"
        subtitle="Every mutation logged by AuditMiddleware. Filter by action, severity, and time window."
      />

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {/* Filters */}
      <Card className="bg-transparent border-white/[0.08]">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest font-mono">Since</span>
            {[1, 6, 24, 168, 720].map(h => (
              <button key={h} onClick={() => { setSinceHours(h); setOffset(0); }} className={`text-[10px] px-3 py-1.5 rounded-full border tracking-widest font-mono ${sinceHours === h ? 'bg-teal-400/15 border-teal-400/40 text-teal-400' : 'border-white/10 text-[var(--text-faint)]'}`}>
                {h === 1 ? '1H' : h === 24 ? '24H' : h === 168 ? '7D' : h === 720 ? '30D' : `${h}H`}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest font-mono">Severity</span>
            {['', 'info', 'warning', 'error', 'critical'].map(s => (
              <button key={s || 'all'} onClick={() => { setSeverityFilter(s); setOffset(0); }} className={`text-[10px] px-3 py-1.5 rounded-full border tracking-widest font-mono ${severityFilter === s ? 'bg-teal-400/15 border-teal-400/40 text-teal-400' : 'border-white/10 text-[var(--text-faint)]'}`}>
                {s ? s.toUpperCase() : 'ALL'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest font-mono">Action</span>
            <select
              value={actionFilter}
              onChange={(e) => { setActionFilter(e.target.value); setOffset(0); }}
              className="text-xs bg-transparent border border-white/10 rounded px-3 py-1.5 font-mono text-[var(--text-secondary)] max-w-xs"
            >
              <option value="">All actions</option>
              {actions.map(({ action, count }) => (
                <option key={action} value={action}>{action} ({count})</option>
              ))}
            </select>
            {(actionFilter || severityFilter || sinceHours !== 24) && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>Reset</Button>
            )}
            <span className="text-[10px] text-[var(--text-faint)] ml-auto font-mono">
              {loading ? 'LOADING…' : `${total} total`}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Events table */}
      <Card className="bg-transparent border-white/[0.08]">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono w-28">When</th>
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono">Action</th>
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono">Resource</th>
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono w-20">Severity</th>
                  <th className="text-right px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono w-16">HTTP</th>
                </tr>
              </thead>
              <tbody>
                {events === null && (
                  <tr><td colSpan={5} className="text-center px-4 py-8 text-[var(--text-faint)]">Loading…</td></tr>
                )}
                {events && events.length === 0 && (
                  <tr><td colSpan={5} className="text-center px-4 py-8 text-[var(--text-faint)]">No events match the current filters.</td></tr>
                )}
                {events && events.map(e => (
                  <>
                    <tr
                      key={e.id}
                      onClick={() => setExpanded(expanded === e.id ? null : e.id)}
                      className="border-b border-white/[0.04] hover:bg-white/[0.015] cursor-pointer"
                    >
                      <td className="px-4 py-2.5 text-[var(--text-faint)] tabular-nums font-mono">{timeAgo(e.timestamp)}</td>
                      <td className="px-4 py-2.5 text-[var(--text-primary)] font-mono">{e.action}</td>
                      <td className="px-4 py-2.5 text-[var(--text-secondary)]">
                        {e.resource_type && <span className="text-[10px] text-[var(--text-faint)] uppercase tracking-wider font-mono mr-2">{e.resource_type}</span>}
                        {e.resource_id && <code className="text-[10px] font-mono text-[var(--text-secondary)]">{e.resource_id.slice(0, 16)}{e.resource_id.length > 16 ? '…' : ''}</code>}
                      </td>
                      <td className="px-4 py-2.5">
                        {e.severity && (
                          <span className={`text-[10px] px-2 py-0.5 rounded border tracking-wider font-mono ${SEVERITY_COLOR[e.severity] || SEVERITY_COLOR.info}`}>
                            {e.severity.toUpperCase()}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-mono">
                        {e.status_code ? (
                          <span className={`${e.status_code.startsWith('2') ? 'text-emerald-400' : e.status_code.startsWith('4') ? 'text-amber-400' : 'text-rose-400'}`}>
                            {e.status_code}
                          </span>
                        ) : <span className="text-[var(--text-faint)]">—</span>}
                      </td>
                    </tr>
                    {expanded === e.id && (
                      <tr key={e.id + '-exp'} className="border-b border-white/[0.06]">
                        <td colSpan={5} className="bg-white/[0.015] px-4 py-4">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-[10px] font-mono text-[var(--text-secondary)]">
                            <div><div className="text-[var(--text-faint)] uppercase tracking-wider mb-1">event id</div>{e.id}</div>
                            <div><div className="text-[var(--text-faint)] uppercase tracking-wider mb-1">request id</div>{e.request_id || '—'}</div>
                            <div><div className="text-[var(--text-faint)] uppercase tracking-wider mb-1">user id</div>{e.user_id || '—'}</div>
                            <div><div className="text-[var(--text-faint)] uppercase tracking-wider mb-1">ip</div>{e.ip_address || '—'}</div>
                            <div className="col-span-2 md:col-span-4"><div className="text-[var(--text-faint)] uppercase tracking-wider mb-1">timestamp (utc)</div>{e.timestamp}</div>
                            {e.details && (
                              <div className="col-span-2 md:col-span-4">
                                <div className="text-[var(--text-faint)] uppercase tracking-wider mb-1">details</div>
                                <pre className="text-[10px] bg-black/30 border border-white/[0.06] rounded p-2 overflow-auto max-h-64 whitespace-pre-wrap break-all">
                                  {JSON.stringify(e.details, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Pagination */}
      {events && total > limit && (
        <div className="flex items-center justify-between text-xs text-[var(--text-faint)]">
          <span className="font-mono">
            {offset + 1}–{Math.min(offset + limit, total)} of {total}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - limit))}>← Previous</Button>
            <Button variant="outline" size="sm" disabled={offset + limit >= total || loading} onClick={() => setOffset(offset + limit)}>Next →</Button>
          </div>
        </div>
      )}
    </div>
  );
}
