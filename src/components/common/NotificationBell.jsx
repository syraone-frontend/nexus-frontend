// NotificationBell — topbar icon that polls /notifications/unread-count,
// opens a compact dropdown with the latest 5 events on click.
import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { notificationText } from '@/utils/notificationText';
import api from '@/lib/http';
import { onNotificationsChanged } from '@/lib/notificationsBus';
import { useAuth } from '@/hooks/useAuth';
import { defaultAudienceForRole } from '@/lib/reportAudience';

const KIND_ICON = {
  session_completed: '✓',
  scoring_finished: '◎',
  blueprint_approved: '✓',
  reviewer_submitted: '◆',
  qc_flag: '!',
  gate_blocked: '⨯',
  audit_recovered: '↺',
};

function timeAgo(ts, t) {
  if (!ts) return '';
  const s = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
  if (s < 60) return t('timeAgo.secondsShort', { count: s });
  if (s < 3600) return t('timeAgo.minutesShort', { count: Math.floor(s / 60) });
  if (s < 86400) return t('timeAgo.hoursShort', { count: Math.floor(s / 3600) });
  return t('timeAgo.daysShort', { count: Math.floor(s / 86400) });
}

export default function NotificationBell() {
  const { user } = useAuth();
  // Open the report audience this role may see (lib/reportAudience)
  const reportAudience = defaultAudienceForRole(user?.role);
  const { t } = useTranslation('common');
  const [unread, setUnread] = useState(0);
  const [events, setEvents] = useState([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  async function fetchUnread() {
    try {
      const r = await api.get('/notifications/unread-count');
      setUnread(r.data?.unread || 0);
    } catch { /* 401/404 — silent */ }
  }

  async function fetchRecent() {
    try {
      const r = await api.get('/notifications?limit=5');
      setEvents(Array.isArray(r.data) ? r.data : []);
    } catch { setEvents([]); }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async mount fetch; value comes from network, not derivable in render.
    fetchUnread();
    // Poll every 60s — quiet, not realtime, no SSE needed for v1.
    const id = setInterval(fetchUnread, 60_000);
    // The 60s tick is a backstop, not the primary signal: when the user marks
    // the feed read elsewhere the badge must drop immediately, not up to a
    // minute later.
    const off = onNotificationsChanged(fetchUnread);
    return () => { clearInterval(id); off(); };
  }, []);

  // Close dropdown on outside click.
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [open]);

  function toggle() {
    if (!open) {
      fetchRecent();
      // Opening the panel is a natural moment to resync the badge with the
      // list the user is about to read.
      fetchUnread();
    }
    setOpen((v) => !v);
  }

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={toggle}
        aria-label={unread > 0 ? t('notificationBell.ariaLabelWithUnread', { count: unread }) : t('notificationBell.ariaLabel')}
        aria-expanded={open}
        style={{
          position: 'relative',
          width: 38, height: 38,
          borderRadius: 10,
          background: 'var(--nr-bg)',
          border: 'none',
          boxShadow: 'var(--nr-raised-xs)',
          display: 'grid', placeItems: 'center',
          cursor: 'pointer',
          color: 'var(--nr-fg-muted)',
          transition: 'color 0.18s, box-shadow 0.18s',
          padding: 0,
        }}
        onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--nr-fg)'; e.currentTarget.style.boxShadow = 'var(--nr-raised-sm)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--nr-fg-muted)'; e.currentTarget.style.boxShadow = 'var(--nr-raised-xs)'; }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 && (
          <span style={{
            position: 'absolute', top: -2, right: -2,
            minWidth: 16, height: 16,
            padding: '0 4px',
            borderRadius: 999,
            background: 'var(--nr-primary)',
            color: '#fff',
            fontSize: 9, fontWeight: 700,
            display: 'grid', placeItems: 'center',
            fontFamily: 'var(--font-mono, monospace)',
            boxShadow: '0 0 0 2px var(--nr-bg)',
          }}>
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 8px)', right: 0,
          width: 340,
          background: 'var(--nr-bg)',
          border: '1px solid var(--nr-border, rgba(0,0,0,0.08))',
          borderRadius: 12,
          boxShadow: 'var(--nr-raised-lg, 0 18px 50px -10px rgba(0,0,0,0.3))',
          overflow: 'hidden',
          zIndex: 100,
        }}>
          <div style={{
            padding: '10px 14px',
            borderBottom: '1px solid rgba(0,0,0,0.06)',
            fontSize: 10,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: 'var(--nr-fg-muted)',
            fontFamily: 'var(--font-mono, monospace)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <span>{t('notificationBell.recentActivity')}</span>
            {unread > 0 && <span style={{ color: 'var(--nr-primary)' }}>{t('notificationBell.unreadCount', { count: unread })}</span>}
          </div>

          <div style={{ maxHeight: 360, overflowY: 'auto' }}>
            {events.length === 0 && (
              <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--nr-fg-muted)' }}>
                {t('notificationBell.noRecent')}
              </div>
            )}
            {events.map(n => {
              const icon = KIND_ICON[n.kind] || '◇';
              const isUnread = !n.read_at;
              return (
                <Link
                  key={n.id}
                  to={n.session_id && reportAudience ? `/reports/${n.session_id}/${reportAudience}` : '/notifications'}
                  onClick={() => setOpen(false)}
                  style={{
                    display: 'block',
                    padding: '10px 14px',
                    borderBottom: '1px solid rgba(0,0,0,0.04)',
                    textDecoration: 'none',
                    background: isUnread ? 'rgba(45, 180, 165, 0.04)' : 'transparent',
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(45, 180, 165, 0.08)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = isUnread ? 'rgba(45, 180, 165, 0.04)' : 'transparent'; }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <span style={{
                      width: 22, height: 22,
                      borderRadius: 6,
                      background: 'rgba(45, 180, 165, 0.10)',
                      color: 'var(--nr-primary)',
                      display: 'grid', placeItems: 'center',
                      fontSize: 11, flexShrink: 0, marginTop: 1,
                    }}>
                      {icon}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: 12,
                        color: 'var(--nr-fg)',
                        fontWeight: isUnread ? 500 : 400,
                        lineHeight: 1.4,
                      }}>
                        {notificationText(t, n).title}
                      </div>
                      {n.detail && (
                        <div style={{
                          fontSize: 10.5,
                          color: 'var(--nr-fg-muted)',
                          marginTop: 3,
                          lineHeight: 1.45,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                        }}>
                          {n.detail}
                        </div>
                      )}
                    </div>
                    <span style={{
                      fontSize: 10,
                      color: 'var(--nr-fg-muted)',
                      fontFamily: 'var(--font-mono, monospace)',
                      flexShrink: 0, marginTop: 1,
                    }}>
                      {timeAgo(n.created_at, t)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>

          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            style={{
              display: 'block',
              padding: '10px 14px',
              textAlign: 'center',
              borderTop: '1px solid rgba(0,0,0,0.06)',
              fontSize: 11,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: 'var(--nr-primary)',
              fontFamily: 'var(--font-mono, monospace)',
              textDecoration: 'none',
            }}
          >
            {t('notificationBell.viewAll')} →
          </Link>
        </div>
      )}
    </div>
  );
}
