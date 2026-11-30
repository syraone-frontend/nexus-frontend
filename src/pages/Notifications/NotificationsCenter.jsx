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

// Tone by meaning (Syra state mapping): done = good, approved/recovered = pine,
// needs a look = butter, blocked = tomato, anything else neutral.
const TONE = {
  good: 'text-sy-good bg-[color-mix(in_srgb,var(--sy-good)_14%,transparent)] border-transparent',
  pine: 'text-[var(--sy-pine-line)] bg-[color-mix(in_srgb,var(--sy-pine)_16%,transparent)] border-transparent',
  butter: 'text-[var(--sy-butter-ink)] bg-[color-mix(in_srgb,var(--sy-butter)_28%,transparent)] border-transparent',
  tomato: 'text-sy-bad bg-[color-mix(in_srgb,var(--sy-tomato)_14%,transparent)] border-transparent',
  plain: 'text-sy-muted bg-sy-well border-transparent',
};

const KIND_META = {
  session_completed: { icon: '✓', color: TONE.good },
  blueprint_approved: { icon: '✓', color: TONE.pine },
  qc_flag: { icon: '!', color: TONE.butter },
  gate_blocked: { icon: '⨯', color: TONE.tomato },
  reviewer_assigned: { icon: '◆', color: TONE.butter },
  scoring_finished: { icon: '✓', color: TONE.good },
  audit_recovered: { icon: '↺', color: TONE.pine },
  default: { icon: '◇', color: TONE.plain },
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
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader
        title={t('notifications.title')}
        subtitle={t('notifications.subtitleSummary', { unread: unreadCount, total: events?.length || 0 })}
        glowColor="amber"
      />

      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="outline" size="sm" className="neu-btn min-h-[34px] px-3.5 text-[12.5px] [html[lang=ar]_&]:text-[14px]" onClick={markAllRead} disabled={unreadCount === 0}>{t('notifications.markAllRead')}</Button>
        <Button variant="outline" size="sm" className="neu-btn min-h-[34px] px-3.5 text-[12.5px] [html[lang=ar]_&]:text-[14px]" onClick={refresh}>{t('notifications.refresh')}</Button>
      </div>

      <FilterBar schema={NOTIF_FILTER_SCHEMA} filters={filters} t={t} shown={visible?.length || 0} total={events?.length || 0} />

      {error && <p className="text-[13px] font-semibold text-sy-bad">{error}</p>}

      {visible === null && <p className="text-sm text-sy-muted">{t('notifications.loading')}</p>}
      {visible && visible.length === 0 && (
        <Card className="glass-card gap-0 py-0 ring-0"><CardContent className="p-12 text-center text-sm text-sy-muted">{events.length === 0 ? t('notifications.emptyState') : t('notifications.noMatching')}</CardContent></Card>
      )}

      <div className="space-y-2">
        {visible && visible.map(e => {
          const meta = KIND_META[e.kind] || KIND_META.default;
          const isRead = !!e.read_at;
          return (
            <Card
              key={e.id}
              className={`glass-card gap-0 py-0 ring-0 cursor-pointer transition-opacity hover:bg-sy-glass-2 ${isRead ? 'opacity-60' : ''}`}
              onClick={() => markRead(e.id)}
              role="button"
              tabIndex={0}
            >
              <CardContent className="px-[18px] py-4 flex items-start gap-4">
                <span className={`shrink-0 w-9 h-9 rounded-full border ${meta.color} flex items-center justify-center text-sm font-bold`}>{meta.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-3">
                    <p className="text-sm font-semibold text-sy-text flex-1">{notificationText(t, e).title}</p>
                    <span className="text-xs text-sy-muted tabular-nums shrink-0">{timeAgo(e.ts, t)}</span>
                  </div>
                  {notificationText(t, e).detail && <p className="text-xs text-sy-muted mt-1 leading-relaxed">{notificationText(t, e).detail}</p>}
                  <div className="flex items-center gap-3 mt-2">
                    {e.sessionId && reportAudience && (
                      <Link
                        to={`/reports/${e.sessionId}/${reportAudience}`}
                        onClick={(ev) => ev.stopPropagation()}
                        className="text-xs font-semibold text-sy-text underline-offset-4 hover:underline"
                      >
                        {t('notifications.openReport')} →
                      </Link>
                    )}
                    <button
                      onClick={(ev) => { ev.stopPropagation(); dismiss(e.id); }}
                      className="text-xs font-semibold text-sy-muted hover:text-sy-bad ms-auto"
                    >
                      {t('notifications.dismiss')}
                    </button>
                  </div>
                </div>
                {!isRead && <span className="w-2 h-2 rounded-full bg-sy-tomato mt-2 shrink-0" aria-label={t('notifications.unread')} />}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
