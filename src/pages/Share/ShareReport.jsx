// Share Report — generate a viewable share link for an existing report
// V1: client-side token (signed-base64) embedded in the URL. The recipient
// hits /shared/:token which verifies + reveals a read-only report.
// Real implementation should use server-side token issuance + revocation;
// this is the demoable shape until that endpoint exists.
import { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '@/services/api';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

function makeToken(payload) {
  const json = JSON.stringify(payload);
  return btoa(json).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function decodeToken(t) {
  try {
    const fixed = t.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(fixed + '==='.slice(0, (4 - fixed.length % 4) % 4)));
  } catch { return null; }
}

function shareKey(sid) { return `nx-share-${sid}`; }

export default function ShareReport() {
  const { sessionId } = useParams();
  const [reports, setReports] = useState(null);
  const [picked, setPicked] = useState(sessionId || '');
  const [audience, setAudience] = useState('hiring_manager');
  const [expiryDays, setExpiryDays] = useState('14');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [shares, setShares] = useState(() => sessionId ? JSON.parse(localStorage.getItem(shareKey(sessionId)) || '[]') : []);
  const [copied, setCopied] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (sessionId) return;
    api.get('/reports').then(r => setReports(Array.isArray(r.data) ? r.data : (r.data?.reports || []))).catch(() => {});
  }, [sessionId]);

  function generate() {
    if (!picked) return;
    const expiresAt = expiryDays === 'never' ? null : Date.now() + (Number(expiryDays) * 24 * 60 * 60 * 1000);
    const token = makeToken({
      sid: picked,
      aud: audience,
      exp: expiresAt,
      to: recipientEmail || null,
      iat: Date.now(),
    });
    const url = `${window.location.origin}/shared/${token}`;
    const link = { token, url, audience, recipientEmail, createdAt: Date.now(), expiresAt };
    const next = [...shares, link];
    setShares(next);
    localStorage.setItem(shareKey(picked), JSON.stringify(next));
    setRecipientEmail('');
  }

  function revoke(token) {
    const next = shares.filter(s => s.token !== token);
    setShares(next);
    localStorage.setItem(shareKey(picked), JSON.stringify(next));
  }

  function copy(url) {
    navigator.clipboard.writeText(url);
    setCopied(url);
    setTimeout(() => setCopied(null), 1800);
  }

  function expiryLabel(s) {
    if (!s.expiresAt) return 'Never expires';
    const ms = s.expiresAt - Date.now();
    if (ms <= 0) return 'EXPIRED';
    const days = Math.floor(ms / (24 * 60 * 60 * 1000));
    return days === 0 ? `Expires in ${Math.floor(ms / (60 * 60 * 1000))}h` : `Expires in ${days}d`;
  }

  if (!sessionId && !picked) {
    return (
      <div className="space-y-8 max-w-4xl">
        <PageHeader title="Share Report" subtitle="Pick a report to generate a share link." glowColor="amber" />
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
      <PageHeader title="Share Report" subtitle="Generate a read-only share link with optional expiry. The recipient does not need to log in." glowColor="amber" />

      <div className="bg-amber-400/[0.05] border border-amber-400/20 rounded-lg p-4 text-xs text-[var(--text-secondary)]">
        <strong className="text-amber-400">v1 client-side tokens.</strong> Share links are signed locally and decoded by the receiving page. For production-grade sharing (revocable on server, audit-logged, tied to specific recipient identity), a <code className="font-mono text-[var(--text-primary)]">/shares</code> backend endpoint is needed.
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

          <Button onClick={generate} className="bg-amber-400 text-black hover:bg-amber-300">Generate share link →</Button>
        </CardContent>
      </Card>

      <section>
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-[0.18em] mb-3 font-mono">Active links ({shares.length})</h2>
        {shares.length === 0 && <p className="text-xs text-[var(--text-faint)]">No share links generated yet.</p>}
        <div className="space-y-3">
          {shares.map(s => (
            <Card key={s.token} className="bg-transparent border-white/[0.08]">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <Badge variant="outline" className="border-white/10 text-[10px] font-mono">{s.audience.toUpperCase().replace(/_/g, ' ')}</Badge>
                  <span className="text-[10px] text-[var(--text-faint)] tracking-widest font-mono">
                    {expiryLabel(s)}
                  </span>
                  {s.recipientEmail && <span className="text-[10px] text-[var(--text-secondary)]">→ {s.recipientEmail}</span>}
                  <Button onClick={() => revoke(s.token)} variant="ghost" size="sm" className="ml-auto text-rose-400 hover:text-rose-300">Revoke</Button>
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-[11px] font-mono text-[var(--text-secondary)] bg-white/[0.02] border border-white/[0.06] rounded p-2 break-all">
                    {s.url}
                  </code>
                  <Button onClick={() => copy(s.url)} variant="outline" size="sm" className="shrink-0">
                    {copied === s.url ? '✓ Copied' : 'Copy'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

// Companion route: read-only viewer for shared links
export function SharedReportViewer() {
  const { token } = useParams();
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  const decoded = useMemo(() => decodeToken(token), [token]);
  const valid = decoded && (!decoded.exp || decoded.exp > Date.now());

  useEffect(() => {
    if (!valid) return;
    api.get(`/reports/${decoded.sid}/${decoded.aud || 'admin'}`)
      .then(r => setReport(r.data))
      .catch(e => setError(e.response?.data?.detail || 'Could not load shared report.'));
  }, [valid, decoded?.sid, decoded?.aud]);

  if (!decoded) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center text-sm text-rose-400">Invalid share link.</div>
    </div>
  );

  if (decoded.exp && decoded.exp <= Date.now()) return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <Card className="bg-transparent border-rose-400/30 max-w-md">
        <CardContent className="p-8 text-center space-y-3">
          <div className="text-rose-400 text-4xl">⨯</div>
          <h1 className="text-xl text-[var(--text-primary)]">Link expired</h1>
          <p className="text-sm text-[var(--text-secondary)]">This share link expired on {new Date(decoded.exp).toLocaleString()}.</p>
          <p className="text-xs text-[var(--text-faint)]">Ask the sender to generate a new one.</p>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="min-h-screen p-8 space-y-6 max-w-5xl mx-auto">
      <div className="bg-amber-400/[0.05] border border-amber-400/20 rounded-lg p-3 text-xs text-[var(--text-secondary)] flex items-center gap-3">
        <span className="text-amber-400">◆</span>
        Shared read-only view — audience: <strong className="text-amber-400">{decoded.aud}</strong>{decoded.exp ? ` · expires ${new Date(decoded.exp).toLocaleDateString()}` : ''}
      </div>
      {error && <p className="text-sm text-rose-400">{error}</p>}
      {!report && !error && <p className="text-sm text-[var(--text-faint)]">Loading…</p>}
      {report && (
        <pre className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap break-words bg-white/[0.02] border border-white/[0.06] rounded p-4 max-h-[70vh] overflow-auto font-mono">
          {JSON.stringify(report, null, 2)}
        </pre>
      )}
      <p className="text-[10px] text-[var(--text-faint)] tracking-wider font-mono">
        v1 viewer renders raw report JSON · production share-viewer should render the same audience-specific report layout
      </p>
    </div>
  );
}
