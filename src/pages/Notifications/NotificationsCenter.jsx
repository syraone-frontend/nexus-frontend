// Notifications Center — feed of platform events
// Backend: GET/POST/DELETE /api/v1/notifications (server-persisted,
// with read-state and soft-dismiss).  Falls back to mock events if the
// endpoint returns empty (fresh install / no producers running yet).
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { notificationText } from '@/utils/notificationText';
import api, { translateError } from '@/lib/http';
import { notificationsChanged } from '@/lib/notificationsBus';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import { NOTIF_FILTER_SCHEMA, NOTIF_DEFAULTS, filterNotifications } from './notificationFilters';
import { useAuth } from '@/hooks/useAuth';
import { defaultAudienceForRole } from '@/lib/reportAudience';

const KIND_META = {
  session_completed: { icon: '✓', color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30' },
  blueprint_approved: { icon: '✓', color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30' },
  qc_flag: { icon: '!', color: 'text-amber-400 bg-amber-400/10 border-amber-400/30' },
  gate_blocked: { icon: '⨯', color: 'text-rose-400 bg-rose-400/10 border-rose-400/30' },
  reviewer_assigned: { icon: '◆', color: 'text-sky-400 bg-sky-400/10 border-sky-400/30' },
  scoring_finished: { icon: '✓', color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30' },
  audit_recovered: { icon: '↺', color: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/30' },
  default: { icon: '◇', color: 'text-[var(--text-faint)] bg-white/5 border-white/10' },
};

function timeAgo(ts, t) {
  if (!ts) return '';
  const d = typeof ts === 'string' ? new Date(ts).getTime() : ts;
  const s = Math.floor((Date.now() - d) / 1000);
  if (s < 60) return t('timeAgo.secondsAgo', { count: s });
  if (s < 3600) return t('timeAgo.minutesAgo', { count: Math.floor(s / 60) });
  if (s < 86400) return t('timeAgo.hoursAgo', { count: Math.floor(s / 3600) });
  return t('timeAgo.daysAgo', { count: Math.floor(s / 86400) });
}

export default function NotificationsCenter() {
  const { user } = useAuth();
  // Open the report audience this role may see (lib/reportAudience)
  const reportAudience = defaultAudienceForRole(user?.role);
  const { t } = useTranslation('common');
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');
  const filters = useFilters({ defaults: NOTIF_DEFAULTS });

  async function refresh() {
    try {
      const r = await api.get('/notifications');
      const rows = Array.isArray(r.data) ? r.data : [];
      setError('');
      setEvents(rows.map(n => ({
        id: n.id,
        kind: n.kind,
        title: n.title,
        detail: n.detail,
        meta: n.meta,
        ts: n.created_at,
        sessionId: n.session_id,
        read_at: n.read_at,
      })));
    } catch (e) {
      // No synthetic fallback — show a real empty feed + a translated error note.
      setEvents([]);
      setError(translateError(e) || t('notifications.loadError'));
    }
  }

  useEffect(() => { refresh(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const visible = useMemo(() => (events ? filterNotifications(events, filters.values) : null), [events, filters.values]);

  async function markRead(id) {
    try {
      await api.post(`/notifications/${id}/read`);
      setEvents(events.map(e => e.id === id ? { ...e, read_at: new Date().toISOString() } : e));
      notificationsChanged();
    } catch { /* silently swallow */ }
  }

  async function markAllRead() {
    try {
      await api.post('/notifications/mark-all-read');
      await refresh();
      notificationsChanged();
    } catch { /* silently swallow */ }
  }

  async function dismiss(id) {
    try {
      await api.delete(`/notifications/${id}`);
      setEvents(events.filter(e => e.id !== id));
      notificationsChanged();
    } catch { /* silently swallow */ }
  }

  const unreadCount = events ? events.filter(e => !e.read_at).length : 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title={t('notifications.title')}
        subtitle={t('notifications.subtitleSummary', { unread: unreadCount, total: events?.length || 0 })}
        glowColor="amber"
      />

      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="outline" size="sm" onClick={markAllRead} disabled={unreadCount === 0}>{t('notifications.markAllRead')}</Button>
        <Button variant="outline" size="sm" onClick={refresh}>{t('notifications.refresh')}</Button>
      </div>

      <FilterBar schema={NOTIF_FILTER_SCHEMA} filters={filters} t={t} shown={visible?.length || 0} total={events?.length || 0} />

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {visible === null && <p className="text-sm text-[var(--text-faint)]">{t('notifications.loading')}</p>}
      {visible && visible.length === 0 && (
        <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-12 text-center text-sm text-[var(--text-faint)]">{events.length === 0 ? t('notifications.emptyState') : t('notifications.noMatching')}</CardContent></Card>
      )}

      <div className="space-y-2">
        {visible && visible.map(e => {
          const meta = KIND_META[e.kind] || KIND_META.default;
          const isRead = !!e.read_at;
          return (
            <Card
              key={e.id}
              className={`bg-transparent border-white/[0.08] transition-opacity ${isRead ? 'opacity-50' : ''}`}
              onClick={() => markRead(e.id)}
              role="button"
              tabIndex={0}
            >
              <CardContent className="p-4 flex items-start gap-4">
                <span className={`shrink-0 w-8 h-8 rounded-full border ${meta.color} flex items-center justify-center text-sm`}>{meta.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-3">
                    <p className="text-sm font-medium text-[var(--text-primary)] flex-1">{notificationText(t, e).title}</p>
                    <span className="text-[10px] text-[var(--text-faint)] font-mono shrink-0">{timeAgo(e.ts, t)}</span>
                  </div>
                  {notificationText(t, e).detail && <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">{notificationText(t, e).detail}</p>}
                  <div className="flex items-center gap-3 mt-2">
                    {e.sessionId && reportAudience && (
                      <Link
                        to={`/reports/${e.sessionId}/${reportAudience}`}
                        onClick={(ev) => ev.stopPropagation()}
                        className="text-[10px] text-amber-400 hover:text-amber-300 tracking-widest uppercase font-mono"
                      >
                        {t('notifications.openReport')} →
                      </Link>
                    )}
                    <button
                      onClick={(ev) => { ev.stopPropagation(); dismiss(e.id); }}
                      className="text-[10px] text-[var(--text-faint)] hover:text-rose-400 tracking-widest uppercase font-mono ml-auto"
                    >
                      {t('notifications.dismiss')}
                    </button>
                  </div>
                </div>
                {!isRead && <span className="w-2 h-2 rounded-full bg-amber-400 mt-2 shrink-0" aria-label={t('notifications.unread')} />}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
