// Notifications Center — feed of platform events
// Backend: GET/POST/DELETE /api/v1/notifications (server-persisted,
// with read-state and soft-dismiss).  Falls back to mock events if the
// endpoint returns empty (fresh install / no producers running yet).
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
  const [usingMock, setUsingMock] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [unreadOnly, setUnreadOnly] = useState(false);

  async function refresh() {
    try {
      const r = await api.get('/notifications');
      const rows = Array.isArray(r.data) ? r.data : [];
      if (rows.length === 0) {
        setEvents(MOCK_EVENTS);
        setUsingMock(true);
      } else {
        setEvents(rows.map(n => ({
          id: n.id,
          kind: n.kind,
          title: n.title,
          detail: n.detail,
          ts: n.created_at,
          sessionId: n.session_id,
          read_at: n.read_at,
        })));
        setUsingMock(false);
      }
    } catch (e) {
      setEvents(MOCK_EVENTS);
      setUsingMock(true);
      setError(e.response?.status >= 500 ? 'Server error loading notifications — showing samples' : '');
    }
  }

  useEffect(() => { refresh(); }, []);

  const visible = useMemo(() => {
    if (!events) return null;
    let out = events;
    if (filter !== 'all') out = out.filter(e => e.kind === filter);
    if (unreadOnly) out = out.filter(e => !e.read_at);
    return out;
  }, [events, filter, unreadOnly]);

  async function markRead(id) {
    if (usingMock) {
      // Mock events have no server-side counterpart; store read-state in local ONLY.
      setEvents(events.map(e => e.id === id ? { ...e, read_at: new Date().toISOString() } : e));
      return;
    }
    try {
      await api.post(`/notifications/${id}/read`);
      setEvents(events.map(e => e.id === id ? { ...e, read_at: new Date().toISOString() } : e));
    } catch { /* silently swallow */ }
  }

  async function markAllRead() {
    if (usingMock) {
      const now = new Date().toISOString();
      setEvents(events.map(e => ({ ...e, read_at: now })));
      return;
    }
    try {
      await api.post('/notifications/mark-all-read');
      await refresh();
    } catch { /* silently swallow */ }
  }

  async function dismiss(id) {
    if (usingMock) {
      setEvents(events.filter(e => e.id !== id));
      return;
    }
    try {
      await api.delete(`/notifications/${id}`);
      setEvents(events.filter(e => e.id !== id));
    } catch { /* silently swallow */ }
  }

  const kindCounts = useMemo(() => {
    if (!events) return {};
    const c = {};
    for (const e of events) c[e.kind] = (c[e.kind] || 0) + 1;
    return c;
  }, [events]);

  const unreadCount = events ? events.filter(e => !e.read_at).length : 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Notifications"
        subtitle={`${unreadCount} unread · ${events?.length || 0} total events on this stream.`}
        glowColor="amber"
      />

      {usingMock && (
        <div className="bg-amber-400/[0.05] border border-amber-400/20 rounded-lg p-3 text-xs text-[var(--text-secondary)]">
          <strong className="text-amber-400">Sample events shown.</strong> No platform notifications have been recorded yet. Real events appear here as the scoring pipeline, gate evaluator, and QC producers fire.
        </div>
      )}

      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="outline" size="sm" onClick={markAllRead} disabled={unreadCount === 0}>Mark all read</Button>
        <Button variant="outline" size="sm" onClick={refresh}>Refresh</Button>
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
                    <p className="text-sm font-medium text-[var(--text-primary)] flex-1">{e.title}</p>
                    <span className="text-[10px] text-[var(--text-faint)] font-mono shrink-0">{timeAgo(e.ts)}</span>
                  </div>
                  {e.detail && <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">{e.detail}</p>}
                  <div className="flex items-center gap-3 mt-2">
                    {e.sessionId && (
                      <Link
                        to={`/reports/${e.sessionId}/admin`}
                        onClick={(ev) => ev.stopPropagation()}
                        className="text-[10px] text-amber-400 hover:text-amber-300 tracking-widest uppercase font-mono"
                      >
                        Open report →
                      </Link>
                    )}
                    <button
                      onClick={(ev) => { ev.stopPropagation(); dismiss(e.id); }}
                      className="text-[10px] text-[var(--text-faint)] hover:text-rose-400 tracking-widest uppercase font-mono ml-auto"
                    >
                      Dismiss
                    </button>
                  </div>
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
