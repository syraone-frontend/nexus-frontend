// Audit Trail browser — every mutation flows through AuditMiddleware
// and lands in the audit_events table. This page is the read-side.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import { buildAuditSchema, buildAuditQuery, AUDIT_DEFAULTS } from './auditFilters';
import RetentionPurgeCard from './RetentionPurgeCard';
import * as sy from '../common/syStyles';

// Audit severity → Syra tone (DESIGN §9.5): critical is a solid tomato badge.
const SEVERITY_COLOR = {
  info: 'faint',
  warning: 'butter',
  error: 'tomato',
  critical: 'tomato',
};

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
  const [expanded, setExpanded] = useState(null);

  const filters = useFilters({ defaults: AUDIT_DEFAULTS });
  const schema = useMemo(() => buildAuditSchema(actions), [actions]);

  useEffect(() => {
    api.get('/audit/actions?since_hours=168').then(r => setActions(r.data?.actions || [])).catch(() => {});
  }, []);

  const { since, severity, action } = filters.values;

  const fetchEvents = useCallback(async (fetchOffset) => {
    setLoading(true);
    setError('');
    try {
      const r = await api.get(`/audit?${buildAuditQuery({ since, severity, action }, { limit, offset: fetchOffset })}`);
      setEvents(r.data.events || []);
      setTotal(r.data.total || 0);
    } catch (e) {
      setError(translateError(e));
    } finally {
      setLoading(false);
    }
  }, [since, severity, action, limit, t]);

  // When filters change: reset to page 0 and fetch immediately.
  useEffect(() => {
    setOffset(0);
    fetchEvents(0);
  }, [fetchEvents]);

  // When the user changes the page (offset) but filters haven't changed, re-fetch.
  useEffect(() => {
    fetchEvents(offset);
  }, [offset, fetchEvents]);

  return (
    <div className="space-y-6 max-w-6xl">
      <PageHeader
        title={t('auditTrail.title')}
        subtitle={t('auditTrail.subtitle')}
      />

      {error && <p className={`text-xs rtl:text-[13px] ${sy.TEXT_ERR}`}>{error}</p>}

      {/* Filters */}
      <Card className={sy.CARD}>
        <CardContent className="p-5">
          <FilterBar schema={schema} filters={filters} t={t} shown={events?.length || 0} total={total} />
        </CardContent>
      </Card>

      {/* Events table */}
      <Card className={`${sy.CARD} py-0`}>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] rtl:text-[14px]">
              <thead>
                <tr className="border-b border-[color:var(--sy-line)]">
                  <th className="text-start px-4 py-2.5 text-[12px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)] w-28">{t('auditTrail.table.when')}</th>
                  <th className="text-start px-4 py-2.5 text-[12px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)]">{t('auditTrail.table.action')}</th>
                  <th className="text-start px-4 py-2.5 text-[12px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)]">{t('auditTrail.table.resource')}</th>
                  <th className="text-start px-4 py-2.5 text-[12px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)] w-20">{t('auditTrail.table.severity')}</th>
                  <th className="text-end px-4 py-2.5 text-[12px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)] w-16">{t('auditTrail.table.http')}</th>
                </tr>
              </thead>
              <tbody>
                {events === null && (
                  <tr><td colSpan={5} className="text-center px-4 py-8 text-[var(--sy-muted)]">{t('auditTrail.table.loading')}</td></tr>
                )}
                {events && events.length === 0 && (
                  <tr><td colSpan={5} className="text-center px-4 py-8 text-[var(--sy-muted)]">{t('auditTrail.table.empty')}</td></tr>
                )}
                {events && events.map(e => (
                  <>
                    <tr
                      key={e.id}
                      onClick={() => setExpanded(expanded === e.id ? null : e.id)}
                      className="border-b border-[color:var(--sy-line)] hover:bg-[var(--sy-well)] cursor-pointer"
                    >
                      <td className="px-4 py-3 text-[var(--sy-muted)] tabular-nums whitespace-nowrap">{timeAgo(e.timestamp, t)}</td>
                      <td className="px-4 py-3 text-[var(--sy-text)] font-semibold">{e.action}</td>
                      <td className="px-4 py-3 text-[var(--sy-text)]">
                        {e.resource_type && <span className={`${sy.BADGE.well} me-2`}>{e.resource_type}</span>}
                        {e.resource_id && <code className="text-[11.5px] rtl:text-[12.5px] font-mono text-[var(--sy-muted)]">{e.resource_id.slice(0, 16)}{e.resource_id.length > 16 ? '…' : ''}</code>}
                      </td>
                      <td className="px-4 py-3">
                        {e.severity && (
                          <span className={e.severity === 'critical' ? sy.BADGE.tomato : sy.STATUS}>
                            {e.severity !== 'critical' && <span aria-hidden className={sy.DOT} style={sy.dot(SEVERITY_COLOR[e.severity] || SEVERITY_COLOR.info)} />}
                            {t(`auditTrail.severity.${e.severity}`, { defaultValue: e.severity.toUpperCase() })}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-end tabular-nums">
                        {e.status_code ? (
                          <span className={`font-semibold ${e.status_code.startsWith('2') ? sy.TEXT_OK : e.status_code.startsWith('4') ? sy.TEXT_WARN : sy.TEXT_ERR}`}>
                            {e.status_code}
                          </span>
                        ) : <span className="text-[var(--sy-muted)]">—</span>}
                      </td>
                    </tr>
                    {expanded === e.id && (
                      <tr key={e.id + '-exp'} className="border-b border-[color:var(--sy-line)]">
                        <td colSpan={5} className="bg-[var(--sy-well)] px-4 py-4">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-[12px] rtl:text-[13.5px] font-mono text-[var(--sy-text)] break-all">
                            <div><div className="section-label rtl:!text-[13px] mb-1 font-sans">{t('auditTrail.details.eventId')}</div>{e.id}</div>
                            <div><div className="section-label rtl:!text-[13px] mb-1 font-sans">{t('auditTrail.details.requestId')}</div>{e.request_id || '—'}</div>
                            <div><div className="section-label rtl:!text-[13px] mb-1 font-sans">{t('auditTrail.details.userId')}</div>{e.user_id || '—'}</div>
                            <div><div className="section-label rtl:!text-[13px] mb-1 font-sans">{t('auditTrail.details.ip')}</div>{e.ip_address || '—'}</div>
                            <div className="col-span-2 md:col-span-4"><div className="section-label rtl:!text-[13px] mb-1 font-sans">{t('auditTrail.details.timestampUtc')}</div>{e.timestamp}</div>
                            {e.details && (
                              <div className="col-span-2 md:col-span-4">
                                <div className="section-label rtl:!text-[13px] mb-1 font-sans">{t('auditTrail.details.details')}</div>
                                {/* TODO(i18n): JSON dump intentionally left as raw debug payload. */}
                                <pre className="text-[11.5px] rtl:text-[12.5px] bg-[var(--sy-glass-2)] text-[var(--sy-text)] border border-[color:var(--sy-line)] rounded-[14px] p-3 overflow-auto max-h-64 whitespace-pre-wrap break-all">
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
        <div className="flex items-center justify-between text-xs rtl:text-[13px] text-[var(--sy-muted)]">
          <span className="tabular-nums">
            {t('auditTrail.pagination.range', {
              from: offset + 1,
              to: Math.min(offset + limit, total),
              total,
            })}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className={sy.BTN_GHOST_SM} disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - limit))}>{t('auditTrail.pagination.previous')}</Button>
            <Button variant="outline" size="sm" className={sy.BTN_GHOST_SM} disabled={offset + limit >= total || loading} onClick={() => setOffset(offset + limit)}>{t('auditTrail.pagination.next')}</Button>
          </div>
        </div>
      )}

      {/* Data retention purge (PRD 9.6) — this page is admin-only, as is the endpoint */}
      <RetentionPurgeCard onPurged={() => fetchEvents(0)} />
    </div>
  );
}
