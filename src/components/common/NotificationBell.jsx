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
  const { t, i18n } = useTranslation('common');
  const isAr = i18n.language?.startsWith('ar');
  const btnRef = useRef(null);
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

  // Escape closes the panel and hands focus back to the bell.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      btnRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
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
        ref={btnRef}
        type="button"
        className="sy-ibtn"
        onClick={toggle}
        aria-label={unread > 0 ? t('notificationBell.ariaLabelWithUnread', { count: unread }) : t('notificationBell.ariaLabel')}
        aria-expanded={open}
        style={{
          position: 'relative',
          borderRadius: '50%',
          background: open ? 'var(--sy-glass-3)' : 'var(--sy-glass-2)',
          border: '1px solid var(--sy-rim)',
          display: 'grid', placeItems: 'center',
          cursor: 'pointer',
          color: open ? 'var(--sy-text)' : 'var(--sy-muted)',
          transition: 'color 0.18s, background-color 0.18s',
          padding: 0,
        }}
        onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--sy-text)'; e.currentTarget.style.background = 'var(--sy-glass-3)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = open ? 'var(--sy-text)' : 'var(--sy-muted)'; e.currentTarget.style.background = open ? 'var(--sy-glass-3)' : 'var(--sy-glass-2)'; }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 && (
          <span style={{
            position: 'absolute', top: -2, insetInlineEnd: -2,
            minWidth: 16, height: 16,
            padding: '0 4px',
            borderRadius: 999,
            background: 'color-mix(in srgb, var(--sy-tomato) 86%, var(--sy-brand-square))',
            color: 'var(--sy-on-tomato)',
            fontSize: isAr ? 11 : 10, fontWeight: 700,
            display: 'grid', placeItems: 'center',
            fontVariantNumeric: 'tabular-nums',
            boxShadow: '0 0 0 2px var(--sy-bg)',
          }}>
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 8px)', insetInlineEnd: 0,
          width: 340,
          maxWidth: 'calc(100vw - 24px)',
          background: 'var(--sy-glass-3)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: '1px solid var(--sy-rim)',
          borderRadius: 18,
          boxShadow: 'var(--sy-shadow-pop)',
          overflow: 'hidden',
          zIndex: 100,
        }}>
          <div style={{
            padding: '12px 16px',
            borderBottom: '1px solid var(--sy-line)',
            fontSize: isAr ? 13.5 : 11.5,
            fontWeight: 700,
            letterSpacing: isAr ? 0 : '0.06em',
            textTransform: isAr ? 'none' : 'uppercase',
            color: 'var(--sy-muted)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <span>{t('notificationBell.recentActivity')}</span>
            {unread > 0 && <span style={{ color: 'var(--sy-text)', fontVariantNumeric: 'tabular-nums' }}>{t('notificationBell.unreadCount', { count: unread })}</span>}
          </div>

          <div style={{ maxHeight: 360, overflowY: 'auto' }}>
            {events.length === 0 && (
              <div style={{ padding: 24, textAlign: 'center', fontSize: isAr ? 14 : 13, color: 'var(--sy-muted)' }}>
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
                    padding: '10px 16px',
                    borderBottom: '1px solid var(--sy-line)',
                    textDecoration: 'none',
                    background: isUnread ? 'color-mix(in srgb, var(--sy-butter) 12%, transparent)' : 'transparent',
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--sy-well)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = isUnread ? 'color-mix(in srgb, var(--sy-butter) 12%, transparent)' : 'transparent'; }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <span style={{
                      width: 24, height: 24,
                      borderRadius: '50%',
                      background: 'var(--sy-well)',
                      color: 'var(--sy-text)',
                      display: 'grid', placeItems: 'center',
                      fontSize: 11, flexShrink: 0, marginTop: 1,
                    }}>
                      {icon}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: isAr ? 14.5 : 13,
                        color: 'var(--sy-text)',
                        fontWeight: isUnread ? 600 : 500,
                        lineHeight: 1.4,
                      }}>
                        {notificationText(t, n).title}
                      </div>
                      {n.detail && (
                        <div style={{
                          fontSize: isAr ? 13.5 : 12,
                          color: 'var(--sy-muted)',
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
                      fontSize: isAr ? 13 : 11.5,
                      color: 'var(--sy-muted)',
                      fontVariantNumeric: 'tabular-nums',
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
              padding: '12px 16px',
              textAlign: 'center',
              fontSize: 13.5,
              fontWeight: 600,
              color: 'var(--sy-text)',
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
