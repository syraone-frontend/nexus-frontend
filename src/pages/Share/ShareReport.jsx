// Share Report — generate a viewable share link via server-side tokens.
// Tokens are issued + revocable by POST/DELETE /api/v1/shares.
// Public resolve endpoint: GET /api/v1/shares/resolve/{token} — no auth.
// Recipients hit /shared/{token} to read the resolved session report.
import { useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { publicApi } from '@/lib/publicHttp';
import { normalizeLanguage } from '@/api/userPreferences';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import { PICKER_FILTER_SCHEMA, PICKER_DEFAULTS, filterPicks } from '@/lib/pickerFilters';

// Lazy-import the cinematic report so the admin-view bundle only loads
// when someone actually opens a shared link.
const CinematicAdminReport = lazy(() => import('@/pages/Reports/admin/CinematicAdminReport'));

// Never the admin report: a link must not expose full traceability data
// (plan Part 8a, Q2). The backend is expected to refuse it too.
const SHAREABLE_AUDIENCES = ['hiring_manager', 'candidate', 'executive'];

// Syra look: glass panes, chip pickers (pressed = ink), 14px fields, ink primary.
const CARD = 'glass-card gap-0 py-0 ring-0';
const FIELD_LABEL = 'text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted mb-2 block';
const CHIP = 'min-h-[30px] pointer-coarse:min-h-11 text-xs font-semibold px-3.5 py-1.5 rounded-full border transition-colors';
const CHIP_ON = 'bg-sy-ink text-sy-on-ink border-transparent';
const CHIP_OFF = 'bg-sy-glass-2 border-sy-line-2 text-sy-text hover:bg-sy-glass-3';
const SY_GOOD_BOX = 'rounded-[18px] border border-sy-rim bg-sy-glass-2';
const SY_BAD_BORDER = 'border-[color-mix(in_srgb,var(--sy-bad)_35%,transparent)]';

function urlFor(token) {
  return `${window.location.origin}/shared/${token}`;
}

export default function ShareReport() {
  const { t } = useTranslation('reports');
  const { sessionId } = useParams();
  const [reports, setReports] = useState(null);
  const [picked, setPicked] = useState(sessionId || '');

  const pickFilters = useFilters({ defaults: PICKER_DEFAULTS });
  const visiblePicks = useMemo(() => filterPicks(reports || [], pickFilters.values), [reports, pickFilters.values]);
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
      setError(translateError(e) || t('share.errors.generate'));
    } finally {
      setSubmitting(false);
    }
  }

  async function revoke(id) {
    try {
      await api.delete(`/shares/${id}`);
      setShares(shares.map(s => s.id === id ? { ...s, is_active: false, revoked_at: new Date().toISOString() } : s));
    } catch (e) {
      setError(translateError(e) || t('share.errors.revoke'));
    }
  }

  async function copy(url) {
    // navigator.clipboard is undefined on plain-HTTP origins (e.g. the dev stack)
    try {
      await navigator.clipboard.writeText(url);
      setError('');
      setCopied(url);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      setError(t('share.errors.copy'));
    }
  }

  function expiryLabel(s) {
    if (!s.expires_at) return t('share.active.neverExpires');
    const ms = new Date(s.expires_at).getTime() - Date.now();
    if (ms <= 0) return t('share.active.expired');
    const days = Math.floor(ms / (24 * 60 * 60 * 1000));
    return days === 0
      ? t('share.active.expiresInHours', { n: Math.floor(ms / (60 * 60 * 1000)) })
      : t('share.active.expiresInDays', { n: days });
  }

  if (!sessionId && !picked) {
    return (
      <div className="space-y-8 max-w-4xl">
        <PageHeader title={t('share.pickerTitle')} subtitle={t('share.pickerSubtitle')} glowColor="amber" />
        {reports === null && <p className="text-sm text-sy-muted">{t('share.loading')}</p>}
        {reports && reports.length === 0 && <p className="text-sm text-sy-muted">{t('share.empty')}</p>}
        {reports && reports.length > 0 && (
          <>
            <FilterBar schema={PICKER_FILTER_SCHEMA} filters={pickFilters} t={t} shown={visiblePicks.length} total={reports.length} />
            {visiblePicks.length === 0
              ? <p className="text-sm text-sy-muted">{t('pickerFilters.noMatch', { defaultValue: 'No candidates match.' })}</p>
              : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {visiblePicks.slice(0, 40).map(r => (
                    <button
                      key={r.session_id}
                      onClick={() => setPicked(r.session_id)}
                      className="glass-card p-4 hover-float text-start hover:bg-sy-glass-2"
                    >
                      <div className="text-sm font-semibold text-sy-text">{r.subject_name || '—'}</div>
                      <div className="text-xs text-sy-muted tabular-nums mt-1">
                        {(r.use_case || '').replace(/_/g, ' ')} · {r.session_id.slice(0, 8)}
                      </div>
                    </button>
                  ))}
                </div>
              )
            }
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <PageHeader title={t('share.title')} subtitle={t('share.subtitle')} glowColor="amber" />

      <div className={`${SY_GOOD_BOX} p-4 text-xs text-sy-text`}>
        <strong className="text-[var(--sy-pine-ink)]">{t('share.tokenInfo')}</strong> {t('share.tokenInfoBody')}
      </div>

      <Card className={CARD}>
        <CardContent className="p-[22px] space-y-5">
          <div>
            <label className={FIELD_LABEL}>{t('share.fields.session')}</label>
            <code className="text-sm font-mono text-sy-text">{(picked || sessionId).slice(0, 8)}…</code>
          </div>

          <div>
            <label className={FIELD_LABEL}>{t('share.fields.audience')}</label>
            <div className="flex gap-2 flex-wrap">
              {SHAREABLE_AUDIENCES.map((v) => (
                <button
                  key={v}
                  onClick={() => setAudience(v)}
                  className={`${CHIP} ${audience === v ? CHIP_ON : CHIP_OFF}`}
                >
                  {t(`share.audience.${v}`)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={FIELD_LABEL}>{t('share.fields.expiresAfter')}</label>
            <div className="flex gap-2 flex-wrap">
              {['1', '7', '14', '30', 'never'].map(d => (
                <button
                  key={d}
                  onClick={() => setExpiryDays(d)}
                  className={`${CHIP} ${expiryDays === d ? CHIP_ON : CHIP_OFF}`}
                >
                  {d === 'never' ? t('share.expiry.never') : t('share.expiry.days', { n: d })}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={FIELD_LABEL}>{t('share.fields.recipientEmail')} <span className="text-sy-muted font-normal">{t('share.fields.optional')}</span></label>
            <Input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder={t('share.fields.recipientPlaceholder')}
              className="neu-input"
            />
          </div>

          <Button onClick={generate} disabled={submitting} className="neu-btn neu-btn-primary">
            {submitting ? t('share.actions.generating') : t('share.actions.generate')}
          </Button>
        </CardContent>
      </Card>

      {error && (
        <p role="alert" className={`text-[13px] font-semibold text-sy-bad border ${SY_BAD_BORDER} bg-[color-mix(in_srgb,var(--sy-bad)_9%,transparent)] rounded-[14px] px-4 py-3`}>{error}</p>
      )}

      <section>
        <h2 className="section-label mb-3">{t('share.active.title', { count: shares.length })}</h2>
        {shares.length === 0 && <p className="text-xs text-sy-muted">{t('share.active.empty')}</p>}
        <div className="space-y-3">
          {shares.map(s => {
            const shareUrl = urlFor(s.token);
            return (
              <Card key={s.id} className={CARD}>
                <CardContent className="px-[18px] py-4 space-y-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <Badge variant="outline" className="rounded-full border-transparent bg-sy-well text-sy-text text-xs font-semibold">{t(`share.audience.${s.audience}`, { defaultValue: s.audience.toUpperCase().replace(/_/g, ' ') })}</Badge>
                    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${s.is_active ? 'text-sy-muted' : 'text-sy-bad'}`}>
                      <span aria-hidden="true" className={`w-[7px] h-[7px] rounded-full ${s.is_active ? 'bg-[var(--sy-pine-ink)]' : 'bg-sy-tomato'}`} />
                      {s.is_active ? expiryLabel(s) : (s.revoked_at ? t('share.active.revoked') : t('share.active.expired'))}
                    </span>
                    {s.recipient_email && <span className="text-xs text-sy-muted">→ {s.recipient_email}</span>}
                    {s.access_count > 0 && (
                      <span className="text-xs font-semibold text-sy-good tabular-nums">{t('share.active.openCount', { count: s.access_count })}</span>
                    )}
                    {s.is_active && (
                      <Button onClick={() => revoke(s.id)} variant="ghost" size="sm" className="ms-auto neu-btn min-h-[34px] px-3.5 text-[12.5px] [html[lang=ar]_&]:text-[14px] text-sy-bad hover:text-sy-bad">{t('share.actions.revoke')}</Button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <code className={`flex-1 text-xs font-mono bg-sy-well rounded-[14px] px-3 py-2.5 break-all ${s.is_active ? 'text-sy-text' : 'text-sy-muted line-through'}`}>
                      {shareUrl}
                    </code>
                    {s.is_active && (
                      <Button onClick={() => copy(shareUrl)} variant="outline" size="sm" className="shrink-0 neu-btn min-h-[34px] px-3.5 text-[12.5px] [html[lang=ar]_&]:text-[14px]">
                        {copied === shareUrl ? t('share.actions.copied') : t('share.actions.copy')}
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

// Companion route: read-only viewer for shared links. Visitors are usually
// not signed in, so the token calls go through publicApi (no auth, no /login
// redirect). /shares/resolve/{token} validates the token and returns
// (session_id, audience, expires_at); /shares/resolve/{token}/report returns
// the shared audience's report.
//
// Interim, until that report endpoint exists (backend item B-3): a signed-in
// visitor loads the report through the existing signed-in endpoint, and an
// anonymous visitor is asked to sign in and is sent back here afterwards.
export function SharedReportViewer() {
  const { t, i18n } = useTranslation('reports');
  const { token } = useParams();
  const [resolved, setResolved] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    publicApi.get(`/shares/resolve/${token}`)
      .then((r) => {
        if (cancelled) return null;
        setResolved(r.data);
        // Never the admin report, even for links created before the picker dropped it
        if (r.data.audience === 'admin') {
          setError(t('share.viewer.adminBlocked'));
          return null;
        }
        return publicApi.get(`/shares/resolve/${token}/report`).catch((e) => {
          // A bare 404 means the token report endpoint isn't deployed yet
          if (e.response?.status !== 404 || e.response?.data?.error_code) throw e;
          if (!localStorage.getItem('nexus_token')) {
            if (!cancelled) setNeedsSignIn(true);
            return null;
          }
          const language = normalizeLanguage(localStorage.getItem('lang') || i18n.language);
          return api.get(`/reports/session/${r.data.session_id}/audience/${r.data.audience}?language=${language}`);
        });
      })
      .then((r) => {
        if (r && !cancelled) setReport(r.data);
      })
      .catch((e) => {
        if (cancelled) return;
        if (e.response?.data?.error_code === 'SHARE_LINK_EXPIRED' || e.response?.status === 410) {
          setExpired(true);
        } else if (e.response?.data?.error_code) {
          // Structured app error (has a translatable error_code) — safe to show.
          setError(translateError(e) || t('share.viewer.errorFallback'));
        } else {
          // No error_code means this is a raw framework-level response (e.g. a
          // generic FastAPI 404 "Not Found" for an audience whose report was
          // never generated) — translateError would leak that string verbatim,
          // so use the friendly fallback instead of trusting response.data.detail.
          setError(t('share.viewer.errorFallback'));
        }
      });
    return () => { cancelled = true; };
  }, [token, t, i18n.language]);

  if (expired) return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <Card className={`${CARD} max-w-md`}>
        <CardContent className="p-8 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-full grid place-items-center text-2xl text-sy-bad bg-[color-mix(in_srgb,var(--sy-tomato)_14%,transparent)]">⨯</div>
          <h1 className="text-xl font-bold tracking-[-0.015em] text-sy-text">{t('share.viewer.expiredTitle')}</h1>
          <p className="text-sm text-sy-muted">{t('share.viewer.expiredBody')}</p>
          <p className="text-xs text-sy-muted">{t('share.viewer.expiredHint')}</p>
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
        background: 'var(--sy-glass-3)',
        WebkitBackdropFilter: 'blur(16px)',
        backdropFilter: 'blur(16px)',
        borderBottom: '1px solid var(--sy-line)',
        padding: '10px 20px',
        fontSize: 12.5,
        fontWeight: 600,
        color: 'var(--sy-muted)',
        display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
      }}
    >
      <span style={{ color: 'var(--sy-butter-ink)' }}>◆</span>
      <span>{t('share.viewer.banner.label')}</span>
      <span style={{ color: 'var(--sy-muted)' }}>·</span>
      <span>{t('share.viewer.banner.audiencePrefix')} <strong style={{ color: 'var(--sy-text)' }}>{t(`share.audience.${resolved.audience}`, { defaultValue: resolved.audience.toUpperCase().replace(/_/g, ' ') })}</strong></span>
      {resolved.expires_at && (
        <>
          <span style={{ color: 'var(--sy-muted)' }}>·</span>
          <span>{t('share.viewer.banner.expiresPrefix')} {new Date(resolved.expires_at).toLocaleDateString(i18n.language)}</span>
        </>
      )}
    </div>
  );

  if (error) return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <Card className={`${CARD} max-w-md`}>
        <CardContent className="p-8 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-full grid place-items-center text-2xl font-bold text-sy-bad bg-[color-mix(in_srgb,var(--sy-tomato)_14%,transparent)]">!</div>
          <h1 className="text-xl font-bold tracking-[-0.015em] text-sy-text">{t('share.viewer.errorTitle')}</h1>
          <p className="text-sm text-sy-muted">{error}</p>
        </CardContent>
      </Card>
    </div>
  );

  if (needsSignIn) return (
    <>
      {banner}
      <div className="min-h-[60vh] flex items-center justify-center p-8">
        <Card className={`${CARD} max-w-md`}>
          <CardContent className="p-8 text-center space-y-4">
            <h1 className="text-xl font-bold tracking-[-0.015em] text-sy-text">{t('share.viewer.signInTitle')}</h1>
            <p className="text-sm text-sy-muted">{t('share.viewer.signInBody')}</p>
            <Link
              to={`/login?next=${encodeURIComponent(`/shared/${token}`)}`}
              className="neu-btn neu-btn-primary"
            >
              {t('share.viewer.signInAction')}
            </Link>
          </CardContent>
        </Card>
      </div>
    </>
  );

  if (!report) return (
    <>
      {banner}
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-sm text-sy-muted">{t('share.viewer.loading')}</p>
      </div>
    </>
  );

  // Render the same cinematic admin report the platform uses internally —
  // the CinematicAdminReport component is pure (takes a report prop and
  // renders; no auth dependencies). For non-admin audiences we still use
  // the same layout — the backend already suppresses restricted fields
  // per audience before the shared-view viewer ever receives the data.
  return (
    <div style={{ background: 'var(--sy-bg)', minHeight: '100vh' }}>
      {banner}
      <Suspense fallback={<div style={{ padding: 48, color: 'var(--sy-muted)' }}>{t('share.viewer.loadingShort')}</div>}>
        <CinematicAdminReport report={report} embedded />
      </Suspense>
    </div>
  );
}
