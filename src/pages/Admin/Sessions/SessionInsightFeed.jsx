import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getSessionInsightFeed, visibleInsights } from '@/api/insightFeed';
import { translateError } from '@/lib/http';
import { formatDateTime } from '@/utils/formatDate';

const KNOWN_TYPES = new Set([
  'profile', 'growth', 'archetype', 'style', 'strength', 'blind_spot',
  'wellbeing', 'learning', 'readiness', 'alignment',
]);

/**
 * Staff micro-insight feed for one session (GET /insight-feed/admin/{id}).
 * Rendered on Session detail, which admins and assessors can open; the
 * backend also scopes assessors to their own candidates. Composite-score
 * entries are filtered out by `visibleInsights`.
 */
export default function SessionInsightFeed({ sessionId }) {
  const { t, i18n } = useTranslation('admin');
  // Tagged with the session it belongs to; anything else reads as loading
  const [result, setResult] = useState({ sessionId: null, status: 'loading', payload: null, error: '' });

  useEffect(() => {
    let cancelled = false;
    getSessionInsightFeed(sessionId)
      .then((payload) => { if (!cancelled) setResult({ sessionId, status: 'ready', payload, error: '' }); })
      .catch((err) => {
        if (cancelled) return;
        if (err?.response?.status === 404) setResult({ sessionId, status: 'noReport', payload: null, error: '' });
        else setResult({ sessionId, status: 'error', payload: null, error: translateError(err) || t('w3Feed.insightFeed.loadError') });
      });
    return () => { cancelled = true; };
  }, [sessionId, t]);

  const state = result.sessionId === sessionId ? result : { status: 'loading', payload: null, error: '' };

  const insights = visibleInsights(state.payload);
  const typeLabel = (type) => t(`w3Feed.insightFeed.types.${KNOWN_TYPES.has(type) ? type : 'other'}`);

  return (
    <section className="space-y-3" data-testid="session-insight-feed">
      <p className="section-label text-xs text-[var(--text-faint)] uppercase">{t('w3Feed.insightFeed.heading')}</p>

      {state.status === 'loading' && (
        <p className="text-sm text-[var(--text-faint)]">{t('w3Feed.insightFeed.loading')}</p>
      )}
      {state.status === 'noReport' && (
        <p className="text-sm text-[var(--text-faint)]">{t('w3Feed.insightFeed.noReport')}</p>
      )}
      {state.status === 'error' && (
        <p role="alert" className="text-sm text-rose-300">{state.error}</p>
      )}
      {state.status === 'ready' && insights.length === 0 && (
        <p className="text-sm text-[var(--text-faint)]">{t('w3Feed.insightFeed.empty')}</p>
      )}

      {state.status === 'ready' && insights.length > 0 && (
        <>
          <ul className="grid gap-3 md:grid-cols-2">
            {insights.map((item) => (
              <li key={item.id ?? item.ordinal} className="glass-card p-4 space-y-1" data-testid="insight-item">
                <span className="inline-block text-[10px] px-2 py-0.5 rounded-full border border-[var(--divider)] text-[var(--text-muted)]">
                  {typeLabel(item.type)}
                </span>
                <p className="text-sm font-semibold text-[var(--text-primary)]" dir="auto">{item.headline}</p>
                {item.body && <p className="text-xs text-[var(--text-secondary)] leading-relaxed" dir="auto">{item.body}</p>}
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-[var(--text-faint)]">
            {t('w3Feed.insightFeed.footnote', {
              when: formatDateTime(state.payload?.generated_at, i18n.language) || '—',
            })}
          </p>
        </>
      )}
    </section>
  );
}
