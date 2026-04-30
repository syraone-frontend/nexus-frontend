// Share Report — generate a viewable share link via server-side tokens.
// Tokens are issued + revocable by POST/DELETE /api/v1/shares.
// Public resolve endpoint: GET /api/v1/shares/resolve/{token} — no auth.
// Recipients hit /shared/{token} to read the resolved session report.
import { useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

// Lazy-import the cinematic report so the admin-view bundle only loads
// when someone actually opens a shared link.
const CinematicAdminReport = lazy(() => import('@/pages/Reports/admin/CinematicAdminReport'));

function urlFor(token) {
  return `${window.location.origin}/shared/${token}`;
}

export default function ShareReport() {
  const { t } = useTranslation('reports');
  // TODO(i18n): Form fields, expiry options, audience selector, share-link UI remain in English.
  const { sessionId } = useParams();
  const [reports, setReports] = useState(null);
  const [picked, setPicked] = useState(sessionId || '');
  const [audience, setAudience] = useState('hiring_manager');
  const [expiryDays, setExpiryDays] = useState('14');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [shares, setShares] = useState([]);
  const [copied, setCopied] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (sessionId) return;
    api.get('/reports').then(r => setReports(Array.isArray(r.data) ? r.data : (r.data?.reports || []))).catch(() => {});
  }, [sessionId]);

  useEffect(() => {
    if (!picked) return;
    api.get(`/shares/session/${picked}`).then(r => {
      setShares(Array.isArray(r.data) ? r.data : []);
    }).catch(() => setShares([]));
  }, [picked]);

  async function generate() {
    if (!picked) return;
    setSubmitting(true);
    setError('');
    try {
      const body = {
        session_id: picked,
        audience,
        recipient_email: recipientEmail || null,
        expires_in_days: expiryDays === 'never' ? null : Number(expiryDays),
      };
      const r = await api.post('/shares', body);
      setShares([r.data, ...shares]);
      setRecipientEmail('');
    } catch (e) {
      setError(e.response?.data?.detail || 'Failed to generate share link.');
    } finally {
      setSubmitting(false);
    }
  }

  async function revoke(id) {
    try {
      await api.delete(`/shares/${id}`);
      setShares(shares.map(s => s.id === id ? { ...s, is_active: false, revoked_at: new Date().toISOString() } : s));
    } catch (e) {
      setError(e.response?.data?.detail || 'Failed to revoke.');
    }
  }

  function copy(url) {
    navigator.clipboard.writeText(url);
    setCopied(url);
    setTimeout(() => setCopied(null), 1800);
  }

  function expiryLabel(s) {
    if (!s.expires_at) return 'Never expires';
    const ms = new Date(s.expires_at).getTime() - Date.now();
    if (ms <= 0) return 'EXPIRED';
    const days = Math.floor(ms / (24 * 60 * 60 * 1000));
    return days === 0 ? `Expires in ${Math.floor(ms / (60 * 60 * 1000))}h` : `Expires in ${days}d`;
  }

  if (!sessionId && !picked) {
    return (
      <div className="space-y-8 max-w-4xl">
        <PageHeader title={t('share.pickerTitle')} subtitle={t('share.pickerSubtitle')} glowColor="amber" />
        {reports === null && <p className="text-sm text-[var(--text-faint)]">Loading…</p>}
        {reports && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {reports.slice(0, 40).map(r => (
              <button
                key={r.session_id}
                onClick={() => setPicked(r.session_id)}
                className="glass-card p-4 hover-float text-left"
              >
                <div className="text-sm text-[var(--text-primary)]">{r.subject_name || '—'}</div>
                <div className="text-[10px] text-[var(--text-faint)] font-mono tracking-wider uppercase mt-1">
                  {(r.use_case || '').replace(/_/g, ' ')} · {r.session_id.slice(0, 8)}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <PageHeader title={t('share.title')} subtitle={t('share.subtitle')} glowColor="amber" />

      <div className="bg-emerald-400/[0.05] border border-emerald-400/20 rounded-lg p-4 text-xs text-[var(--text-secondary)]">
        <strong className="text-emerald-400">Server-issued tokens.</strong> Each link is stored server-side, revocable instantly, and access is logged. Anyone with the link reads the report; binding to a specific recipient email is advisory — the API does not enforce sender/recipient identity.
      </div>

      <Card className="bg-transparent border-white/[0.08]">
        <CardContent className="p-6 space-y-5">
          <div>
            <label className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2 block">Session</label>
            <code className="text-sm font-mono text-[var(--text-primary)]">{(picked || sessionId).slice(0, 8)}…</code>
          </div>

          <div>
            <label className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2 block">Audience</label>
            <div className="flex gap-2 flex-wrap">
              {[
                ['admin', 'Admin'],
                ['hiring_manager', 'Hiring Manager'],
                ['candidate', 'Candidate'],
                ['executive', 'Executive'],
              ].map(([v, l]) => (
                <button
                  key={v}
                  onClick={() => setAudience(v)}
                  className={`text-[10px] px-3 py-1.5 rounded-full border tracking-widest font-mono ${audience === v ? 'bg-amber-400/15 border-amber-400/40 text-amber-400' : 'border-white/10 text-[var(--text-faint)] hover:text-[var(--text-secondary)]'}`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2 block">Expires after</label>
            <div className="flex gap-2 flex-wrap">
              {['1', '7', '14', '30', 'never'].map(d => (
                <button
                  key={d}
                  onClick={() => setExpiryDays(d)}
                  className={`text-[10px] px-3 py-1.5 rounded-full border tracking-widest font-mono ${expiryDays === d ? 'bg-amber-400/15 border-amber-400/40 text-amber-400' : 'border-white/10 text-[var(--text-faint)] hover:text-[var(--text-secondary)]'}`}
                >
                  {d === 'never' ? 'NEVER' : `${d}D`}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2 block">Bind to recipient email <span className="text-[var(--text-faint)] normal-case font-normal">(optional)</span></label>
            <Input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="manager@company.com"
              className="bg-transparent border-white/[0.08]"
            />
          </div>

          <Button onClick={generate} disabled={submitting} className="bg-amber-400 text-black hover:bg-amber-300">
            {submitting ? 'Generating…' : 'Generate share link →'}
          </Button>
        </CardContent>
      </Card>

      <section>
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-[0.18em] mb-3 font-mono">Active links ({shares.length})</h2>
        {shares.length === 0 && <p className="text-xs text-[var(--text-faint)]">No share links generated yet.</p>}
        <div className="space-y-3">
          {shares.map(s => {
            const shareUrl = urlFor(s.token);
            return (
              <Card key={s.id} className="bg-transparent border-white/[0.08]">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <Badge variant="outline" className="border-white/10 text-[10px] font-mono">{s.audience.toUpperCase().replace(/_/g, ' ')}</Badge>
                    <span className={`text-[10px] tracking-widest font-mono ${s.is_active ? 'text-[var(--text-faint)]' : 'text-rose-400'}`}>
                      {s.is_active ? expiryLabel(s) : (s.revoked_at ? 'REVOKED' : 'EXPIRED')}
                    </span>
                    {s.recipient_email && <span className="text-[10px] text-[var(--text-secondary)]">→ {s.recipient_email}</span>}
                    {s.access_count > 0 && (
                      <span className="text-[10px] text-emerald-400 tracking-widest font-mono">· {s.access_count} OPEN{s.access_count === 1 ? '' : 'S'}</span>
                    )}
                    {s.is_active && (
                      <Button onClick={() => revoke(s.id)} variant="ghost" size="sm" className="ml-auto text-rose-400 hover:text-rose-300">Revoke</Button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <code className={`flex-1 text-[11px] font-mono bg-white/[0.02] border border-white/[0.06] rounded p-2 break-all ${s.is_active ? 'text-[var(--text-secondary)]' : 'text-[var(--text-faint)] line-through'}`}>
                      {shareUrl}
                    </code>
                    {s.is_active && (
                      <Button onClick={() => copy(shareUrl)} variant="outline" size="sm" className="shrink-0">
                        {copied === shareUrl ? '✓ Copied' : 'Copy'}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// Companion route: read-only viewer for shared links.
// Calls /shares/resolve/{token} (public, no auth) to validate the token
// and get (session_id, audience); then fetches the report payload.
export function SharedReportViewer() {
  const { token } = useParams();
  const [resolved, setResolved] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    api.get(`/shares/resolve/${token}`)
      .then((r) => {
        setResolved(r.data);
        return api.get(`/reports/${r.data.session_id}/${r.data.audience || 'admin'}`);
      })
      .then((r) => {
        if (r) setReport(r.data);
      })
      .catch((e) => {
        if (e.response?.status === 410) {
          setExpired(true);
        } else {
          setError(e.response?.data?.detail || 'Could not load shared report.');
        }
      });
  }, [token]);

  if (expired) return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <Card className="bg-transparent border-rose-400/30 max-w-md">
        <CardContent className="p-8 text-center space-y-3">
          <div className="text-rose-400 text-4xl">⨯</div>
          <h1 className="text-xl text-[var(--text-primary)]">Link no longer valid</h1>
          <p className="text-sm text-[var(--text-secondary)]">This share link has been revoked or has expired.</p>
          <p className="text-xs text-[var(--text-faint)]">Ask the sender to generate a new one.</p>
        </CardContent>
      </Card>
    </div>
  );

  // Shared-view banner: pinned to top, informs the viewer they're on a
  // read-only link and surfaces expiry if present.
  const banner = resolved && (
    <div
      style={{
        position: 'sticky', top: 0, zIndex: 40,
        background: 'rgba(11, 26, 51, 0.92)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(255,255,255,0.10)',
        padding: '10px 20px',
        fontFamily: "'IBM Plex Mono', monospace",
        fontSize: 11,
        color: '#cfd4dc',
        letterSpacing: '0.1em',
        display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
      }}
    >
      <span style={{ color: '#5be9d3' }}>◆</span>
      <span>SHARED READ-ONLY VIEW</span>
      <span style={{ opacity: 0.4 }}>·</span>
      <span>AUDIENCE: <strong style={{ color: '#5be9d3' }}>{resolved.audience.toUpperCase().replace(/_/g, ' ')}</strong></span>
      {resolved.expires_at && (
        <>
          <span style={{ opacity: 0.4 }}>·</span>
          <span>EXPIRES {new Date(resolved.expires_at).toLocaleDateString()}</span>
        </>
      )}
    </div>
  );

  if (error) return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <Card className="bg-transparent border-rose-400/30 max-w-md">
        <CardContent className="p-8 text-center space-y-3">
          <div className="text-rose-400 text-4xl">!</div>
          <h1 className="text-xl text-[var(--text-primary)]">Could not load report</h1>
          <p className="text-sm text-[var(--text-secondary)]">{error}</p>
        </CardContent>
      </Card>
    </div>
  );

  if (!report) return (
    <>
      {banner}
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-sm text-[var(--text-faint)]">Loading report…</p>
      </div>
    </>
  );

  // Render the same cinematic admin report the platform uses internally —
  // the CinematicAdminReport component is pure (takes a report prop and
  // renders; no auth dependencies). For non-admin audiences we still use
  // the same layout — the backend already suppresses restricted fields
  // per audience before the shared-view viewer ever receives the data.
  return (
    <div style={{ background: '#06080d', minHeight: '100vh' }}>
      {banner}
      <Suspense fallback={<div style={{ padding: 48, color: '#cfd4dc', fontFamily: 'monospace' }}>Loading…</div>}>
        <CinematicAdminReport report={report} embedded />
      </Suspense>
    </div>
  );
}
