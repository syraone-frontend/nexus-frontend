// Audit Trail browser — every mutation flows through AuditMiddleware
// and lands in the audit_events table. This page is the read-side.
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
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

const SINCE_BUCKETS = [
  { hours: 1, key: '1H' },
  { hours: 6, key: '6H' },
  { hours: 24, key: '24H' },
  { hours: 168, key: '7D' },
  { hours: 720, key: '30D' },
];

const SEVERITY_KEYS = ['', 'info', 'warning', 'error', 'critical'];

function timeAgo(ts, t) {
  if (!ts) return '';
  const ms = new Date(ts).getTime();
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60) return t('auditTrail.timeAgo.seconds', { n: s });
  if (s < 3600) return t('auditTrail.timeAgo.minutes', { n: Math.floor(s / 60) });
  if (s < 86400) return t('auditTrail.timeAgo.hours', { n: Math.floor(s / 3600) });
  return t('auditTrail.timeAgo.days', { n: Math.floor(s / 86400) });
}

export default function AuditTrail() {
  const { t } = useTranslation('admin');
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
      .catch(e => setError(e.response?.data?.detail || t('auditTrail.errors.loadFailed')))
      .finally(() => setLoading(false));
  }, [actionFilter, severityFilter, sinceHours, offset, limit, t]);

  function resetFilters() {
    setActionFilter('');
    setSeverityFilter('');
    setSinceHours(24);
    setOffset(0);
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <PageHeader
        title={t('auditTrail.title')}
        subtitle={t('auditTrail.subtitle')}
      />

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {/* Filters */}
      <Card className="bg-transparent border-white/[0.08]">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest font-mono">{t('auditTrail.filters.since')}</span>
            {SINCE_BUCKETS.map(({ hours, key }) => (
              <button
                key={hours}
                onClick={() => { setSinceHours(hours); setOffset(0); }}
                className={`text-[10px] px-3 py-1.5 rounded-full border tracking-widest font-mono ${sinceHours === hours ? 'bg-teal-400/15 border-teal-400/40 text-teal-400' : 'border-white/10 text-[var(--text-faint)]'}`}
              >
                {t(`auditTrail.since.${key}`)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest font-mono">{t('auditTrail.filters.severity')}</span>
            {SEVERITY_KEYS.map(s => (
              <button
                key={s || 'all'}
                onClick={() => { setSeverityFilter(s); setOffset(0); }}
                className={`text-[10px] px-3 py-1.5 rounded-full border tracking-widest font-mono ${severityFilter === s ? 'bg-teal-400/15 border-teal-400/40 text-teal-400' : 'border-white/10 text-[var(--text-faint)]'}`}
              >
                {s ? t(`auditTrail.severity.${s}`) : t('auditTrail.filters.allSeverities')}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[10px] text-[var(--text-faint)] uppercase tracking-widest font-mono">{t('auditTrail.filters.action')}</span>
            <select
              value={actionFilter}
              onChange={(e) => { setActionFilter(e.target.value); setOffset(0); }}
              className="text-xs bg-transparent border border-white/10 rounded px-3 py-1.5 font-mono text-[var(--text-secondary)] max-w-xs"
            >
              <option value="">{t('auditTrail.filters.allActions')}</option>
              {actions.map(({ action, count }) => (
                <option key={action} value={action}>{action} ({count})</option>
              ))}
            </select>
            {(actionFilter || severityFilter || sinceHours !== 24) && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>{t('auditTrail.filters.reset')}</Button>
            )}
            <span className="text-[10px] text-[var(--text-faint)] ml-auto font-mono">
              {loading ? t('auditTrail.status.loading') : t('auditTrail.status.totalCount', { count: total })}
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
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono w-28">{t('auditTrail.table.when')}</th>
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono">{t('auditTrail.table.action')}</th>
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono">{t('auditTrail.table.resource')}</th>
                  <th className="text-left px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono w-20">{t('auditTrail.table.severity')}</th>
                  <th className="text-right px-4 py-3 text-[var(--text-faint)] uppercase tracking-wider font-mono w-16">{t('auditTrail.table.http')}</th>
                </tr>
              </thead>
              <tbody>
                {events === null && (
                  <tr><td colSpan={5} className="text-center px-4 py-8 text-[var(--text-faint)]">{t('auditTrail.table.loading')}</td></tr>
                )}
                {events && events.length === 0 && (
                  <tr><td colSpan={5} className="text-center px-4 py-8 text-[var(--text-faint)]">{t('auditTrail.table.empty')}</td></tr>
                )}
                {events && events.map(e => (
                  <>
                    <tr
                      key={e.id}
                      onClick={() => setExpanded(expanded === e.id ? null : e.id)}
                      className="border-b border-white/[0.04] hover:bg-white/[0.015] cursor-pointer"
                    >
                      <td className="px-4 py-2.5 text-[var(--text-faint)] tabular-nums font-mono">{timeAgo(e.timestamp, t)}</td>
                      <td className="px-4 py-2.5 text-[var(--text-primary)] font-mono">{e.action}</td>
                      <td className="px-4 py-2.5 text-[var(--text-secondary)]">
                        {e.resource_type && <span className="text-[10px] text-[var(--text-faint)] uppercase tracking-wider font-mono mr-2">{e.resource_type}</span>}
                        {e.resource_id && <code className="text-[10px] font-mono text-[var(--text-secondary)]">{e.resource_id.slice(0, 16)}{e.resource_id.length > 16 ? '…' : ''}</code>}
                      </td>
                      <td className="px-4 py-2.5">
                        {e.severity && (
                          <span className={`text-[10px] px-2 py-0.5 rounded border tracking-wider font-mono ${SEVERITY_COLOR[e.severity] || SEVERITY_COLOR.info}`}>
                            {t(`auditTrail.severity.${e.severity}`, { defaultValue: e.severity.toUpperCase() })}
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
                            <div><div className="text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('auditTrail.details.eventId')}</div>{e.id}</div>
                            <div><div className="text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('auditTrail.details.requestId')}</div>{e.request_id || '—'}</div>
                            <div><div className="text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('auditTrail.details.userId')}</div>{e.user_id || '—'}</div>
                            <div><div className="text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('auditTrail.details.ip')}</div>{e.ip_address || '—'}</div>
                            <div className="col-span-2 md:col-span-4"><div className="text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('auditTrail.details.timestampUtc')}</div>{e.timestamp}</div>
                            {e.details && (
                              <div className="col-span-2 md:col-span-4">
                                <div className="text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('auditTrail.details.details')}</div>
                                {/* TODO(i18n): JSON dump intentionally left as raw debug payload. */}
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
            {t('auditTrail.pagination.range', {
              from: offset + 1,
              to: Math.min(offset + limit, total),
              total,
            })}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - limit))}>{t('auditTrail.pagination.previous')}</Button>
            <Button variant="outline" size="sm" disabled={offset + limit >= total || loading} onClick={() => setOffset(offset + limit)}>{t('auditTrail.pagination.next')}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
