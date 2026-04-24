// Notifications Center — feed of platform events
// V1: pulls from /admin/insight-feed if available, falls back to mock data.
// Real backend wiring: /api/v1/notifications endpoint pending.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/services/api';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const KIND_META = {
  session_completed: { icon: '✓', color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30', label: 'Session Completed' },
  blueprint_approved: { icon: '✓', color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30', label: 'Blueprint Approved' },
  qc_flag: { icon: '!', color: 'text-amber-400 bg-amber-400/10 border-amber-400/30', label: 'QC Flag' },
  gate_blocked: { icon: '⨯', color: 'text-rose-400 bg-rose-400/10 border-rose-400/30', label: 'Gate Blocked' },
  reviewer_assigned: { icon: '◆', color: 'text-sky-400 bg-sky-400/10 border-sky-400/30', label: 'Reviewer Assigned' },
  scoring_finished: { icon: '✓', color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30', label: 'Scoring Finished' },
  audit_recovered: { icon: '↺', color: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/30', label: 'Audit Recovered' },
  default: { icon: '◇', color: 'text-[var(--text-faint)] bg-white/5 border-white/10', label: 'Event' },
};

function timeAgo(ts) {
  if (!ts) return '';
  const t = typeof ts === 'string' ? new Date(ts).getTime() : ts;
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

const MOCK_EVENTS = [
  { id: 'm1', kind: 'session_completed', title: 'Salma El-Marsfawy completed assessment', detail: 'Composite 75/100 · 18 visible dimensions', ts: Date.now() - 1000 * 60 * 7,  sessionId: '06372e35-6e7a-4727-9d9f-4794e518cceb' },
  { id: 'm2', kind: 'qc_flag',         title: '2 QC flags raised on session #f4a2…', detail: 'Item-level inconsistency detected — review before release', ts: Date.now() - 1000 * 60 * 22 },
  { id: 'm3', kind: 'blueprint_approved', title: 'Senior PM blueprint approved', detail: 'BQ 0.78 · ready for selection-grade use', ts: Date.now() - 1000 * 60 * 60 * 2 },
  { id: 'm4', kind: 'audit_recovered', title: 'Audit circuit breaker recovered', detail: '/health probe successful — all routes resumed', ts: Date.now() - 1000 * 60 * 60 * 3 },
  { id: 'm5', kind: 'gate_blocked',    title: 'Role-fit gate blocked — Engineering Lead', detail: 'BQ below threshold (0.32) — selection use prohibited', ts: Date.now() - 1000 * 60 * 60 * 5 },
  { id: 'm6', kind: 'reviewer_assigned', title: '2 reviewers assigned to Marketing Director blueprint', detail: 'Awaiting agreement — current η = 0.61', ts: Date.now() - 1000 * 60 * 60 * 8 },
  { id: 'm7', kind: 'scoring_finished',  title: 'Pipeline run completed for batch #B-204', detail: '12 sessions scored · 3 routed to QC', ts: Date.now() - 1000 * 60 * 60 * 14 },
];

export default function NotificationsCenter() {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [readIds, setReadIds] = useState(() => new Set(JSON.parse(localStorage.getItem('nx-noti-read') || '[]')));

  useEffect(() => {
    api.get('/admin/insight-feed').then(r => {
      const apiEvents = Array.isArray(r.data?.events) ? r.data.events : (Array.isArray(r.data) ? r.data : []);
      if (apiEvents.length) {
        setEvents(apiEvents.map((e, i) => ({
          id: e.id || `api-${i}`,
          kind: e.kind || e.type || 'default',
          title: e.title || e.message || 'Event',
          detail: e.detail || e.description || '',
          ts: e.created_at || e.ts || e.timestamp,
          sessionId: e.session_id,
        })));
      } else {
        setEvents(MOCK_EVENTS);
      }
    }).catch(() => {
      setEvents(MOCK_EVENTS);
    });
  }, []);

  const visible = useMemo(() => {
    if (!events) return null;
    let out = events;
    if (filter !== 'all') out = out.filter(e => e.kind === filter);
    if (unreadOnly) out = out.filter(e => !readIds.has(e.id));
    return out;
  }, [events, filter, unreadOnly, readIds]);

  function markRead(id) {
    const next = new Set(readIds);
    next.add(id);
    setReadIds(next);
    localStorage.setItem('nx-noti-read', JSON.stringify([...next]));
  }
  function markAllRead() {
    if (!events) return;
    const next = new Set(events.map(e => e.id));
    setReadIds(next);
    localStorage.setItem('nx-noti-read', JSON.stringify([...next]));
  }
  function clearRead() {
    setReadIds(new Set());
    localStorage.setItem('nx-noti-read', '[]');
  }

  const kindCounts = useMemo(() => {
    if (!events) return {};
    const c = {};
    for (const e of events) c[e.kind] = (c[e.kind] || 0) + 1;
    return c;
  }, [events]);

  const unreadCount = events ? events.filter(e => !readIds.has(e.id)).length : 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Notifications"
        subtitle={`${unreadCount} unread · ${events?.length || 0} total events on this stream.`}
        glowColor="amber"
      />

      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="outline" size="sm" onClick={markAllRead} disabled={unreadCount === 0}>Mark all read</Button>
        <Button variant="ghost" size="sm" onClick={clearRead}>Reset</Button>
        <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] ml-auto">
          <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} className="accent-amber-400" />
          Unread only
        </label>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <button onClick={() => setFilter('all')} className={`text-[10px] px-3 py-1.5 rounded-full border tracking-[0.14em] uppercase font-mono ${filter === 'all' ? 'bg-amber-400/15 border-amber-400/40 text-amber-400' : 'border-white/10 text-[var(--text-faint)] hover:text-[var(--text-secondary)]'}`}>
          All ({events?.length || 0})
        </button>
        {Object.entries(kindCounts).map(([kind, n]) => {
          const meta = KIND_META[kind] || KIND_META.default;
          return (
            <button key={kind} onClick={() => setFilter(kind)} className={`text-[10px] px-3 py-1.5 rounded-full border tracking-[0.14em] uppercase font-mono ${filter === kind ? meta.color : 'border-white/10 text-[var(--text-faint)] hover:text-[var(--text-secondary)]'}`}>
              {meta.label} ({n})
            </button>
          );
        })}
      </div>

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {visible === null && <p className="text-sm text-[var(--text-faint)]">Loading…</p>}
      {visible && visible.length === 0 && (
        <Card className="bg-transparent border-white/[0.08]"><CardContent className="p-12 text-center text-sm text-[var(--text-faint)]">No matching events.</CardContent></Card>
      )}

      <div className="space-y-2">
        {visible && visible.map(e => {
          const meta = KIND_META[e.kind] || KIND_META.default;
          const isRead = readIds.has(e.id);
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
                    <p className="text-sm font-medium text-[var(--text-primary)] flex-1">{e.title}</p>
                    <span className="text-[10px] text-[var(--text-faint)] font-mono shrink-0">{timeAgo(e.ts)}</span>
                  </div>
                  {e.detail && <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">{e.detail}</p>}
                  {e.sessionId && (
                    <Link
                      to={`/reports/${e.sessionId}/admin`}
                      onClick={(ev) => ev.stopPropagation()}
                      className="text-[10px] text-amber-400 hover:text-amber-300 tracking-widest uppercase mt-2 inline-block font-mono"
                    >
                      Open report →
                    </Link>
                  )}
                </div>
                {!isRead && <span className="w-2 h-2 rounded-full bg-amber-400 mt-2 shrink-0" aria-label="unread" />}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
