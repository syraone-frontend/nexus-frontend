/**
 * AICoach.jsx
 * Minimal AI Coach interface — contextual chat about a specific report.
 * Route: /coach
 */
import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api, { translateError } from '@/lib/http';
import { normalizeLanguage } from '@/api/userPreferences';

const SUGGESTED_QUESTION_KEYS = [
  'strengths',
  'blindSpots',
  'nextDecision',
  'leadership',
  'burnout',
  'learning',
  'future',
];

export default function AICoach() {
  const { t, i18n } = useTranslation('reports');
  const { user } = useAuth();
  const SUGGESTED_QUESTIONS = SUGGESTED_QUESTION_KEYS.map((k) => t(`coach.suggested.${k}`));
  const [reports, setReports] = useState([]);
  const [reportId, setReportId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingReports, setLoadingReports] = useState(true);
  const scrollRef = useRef(null);

  // Load available reports for the current user
  useEffect(() => {
    async function load() {
      try {
        const sessionsRes = await api.get('/sessions/my/sessions');
        const sessions = sessionsRes.data || [];
        const allReports = [];
        const reportLanguage = normalizeLanguage(localStorage.getItem('lang') || i18n.language);
        for (const s of sessions) {
          try {
            const r = await api.get(`/reports/session/${s.id}?language=${reportLanguage}`);
            if (Array.isArray(r.data)) allReports.push(...r.data);
          } catch { /* ignore */ }
        }
        setReports(allReports);
        if (allReports.length && !reportId) setReportId(allReports[0].id);
      } catch { /* ignore */ }
      setLoadingReports(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, i18n.language]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length]);

  const send = async (text) => {
    const q = (text || question).trim();
    if (!q || !reportId || loading) return;
    setQuestion('');
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const res = await api.post('/ai-coach/chat', {
        report_id: reportId,
        question: q,
      });
      setMessages((m) => [...m, {
        role: 'coach',
        text: res.data.answer,
        references: res.data.references || [],
      }]);
    } catch (err) {
      setMessages((m) => [...m, {
        role: 'coach',
        text: `${t('coach.errorPrefix')} (${translateError(err)}).`,
        error: true,
      }]);
    }
    setLoading(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 128px)' }}>
      {/* Header */}
      <div className="glass-card p-5 sm:p-6 mb-4 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[clamp(28px,2.6vw,38px)] font-semibold leading-[1.04] tracking-[-0.025em] text-[var(--sy-text)]">
              {t('coach.title')}
            </h1>
            <p className="text-[13.5px] mt-1.5 text-[var(--sy-muted)]">
              {t('coach.header.subtitle')}
            </p>
          </div>
          {reports.length > 0 && (
            <select
              value={reportId || ''}
              onChange={(e) => setReportId(e.target.value)}
              className="h-11 min-w-[260px] max-w-full rounded-full border border-[var(--sy-line-2)] bg-[var(--sy-glass-2)] px-4 text-[13.5px] font-semibold text-[var(--sy-text)] tabular-nums outline-none focus-visible:border-[var(--sy-text)] cursor-pointer"
            >
              {reports.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.audience_type} · {new Date(r.generated_at).toLocaleDateString(i18n.language)}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Conversation */}
      <div
        ref={scrollRef}
        className="glass-card p-5 sm:p-6 animate-fade-in"
        style={{ flex: 1, overflowY: 'auto', minHeight: 300 }}
      >
        {loadingReports ? (
          <div className="text-center py-12 text-[13.5px] text-[var(--sy-muted)]">
            {t('coach.loadingReports')}
          </div>
        ) : reports.length === 0 ? (
          <div className="text-center py-12 text-[13.5px] text-[var(--sy-muted)]">
            {t('coach.noReports')}
          </div>
        ) : messages.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 12px' }}>
            <div
              aria-hidden="true"
              className="mx-auto mb-5 grid h-[72px] w-[72px] place-items-center rounded-[22px] bg-[var(--sy-pine)] text-[32px] font-bold text-[var(--sy-on-pine)] shadow-[var(--sy-shadow-tile)]"
            >
              ⬡
            </div>
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] mb-2 text-[var(--sy-text)]">
              {t('coach.intro.title')}
            </h2>
            <p className="text-[13.5px] mb-6 text-[var(--sy-muted)]">
              {t('coach.intro.subtitle')}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', maxWidth: 720, margin: '0 auto' }}>
              {SUGGESTED_QUESTIONS.map((q, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => send(q)}
                  className="min-h-11 rounded-full border border-[var(--sy-line-2)] bg-[var(--sy-glass-2)] px-4 py-2 text-[13px] font-semibold text-[var(--sy-text)] transition-colors hover:bg-[var(--sy-glass-3)] hover:border-[var(--sy-text)] cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {messages.map((m, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start',
                }}
              >
                <div
                  className={m.role === 'user'
                    ? 'bg-[var(--sy-ink)] text-[var(--sy-on-ink)]'
                    : 'border border-[var(--sy-rim)] bg-[var(--sy-glass-2)] text-[var(--sy-text)]'}
                  style={{
                    maxWidth: '78%',
                    padding: '12px 16px',
                    borderRadius: 18,
                    fontSize: 14,
                    lineHeight: 1.55,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {m.text.split('**').map((part, j) => (j % 2 === 1 ? <strong key={j}>{part}</strong> : part))}
                  {m.references && m.references.length > 0 && (
                    <div className="mt-2.5 pt-2.5 border-t border-[var(--sy-line)] text-xs font-semibold text-[var(--sy-muted)]">
                      {t('coach.drewFromPrefix')} {m.references.join(', ')}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                <div className="rounded-[18px] border border-[var(--sy-rim)] bg-[var(--sy-glass-2)] px-4 py-3 text-[13px] text-[var(--sy-muted)]">
                  {t('coach.thinking')}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Composer */}
      {reports.length > 0 && (
        <div style={{ marginTop: 16, display: 'flex', gap: 12 }}>
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder={t('coach.composer.placeholder')}
            className="h-12 flex-1 min-w-0 rounded-full border border-[var(--sy-line-2)] bg-[var(--sy-glass-2)] px-5 text-[15px] text-[var(--sy-text)] outline-none placeholder:text-[var(--sy-faint)] focus:border-[var(--sy-text)]"
          />
          <button
            type="button"
            onClick={() => send()}
            disabled={!question.trim() || loading}
            className="h-12 shrink-0 rounded-full bg-[var(--sy-ink)] px-6 text-[13.5px] font-semibold text-[var(--sy-on-ink)] transition-[filter] hover:brightness-[1.15] dark:hover:brightness-[.92] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            {t('coach.composer.send')}
          </button>
        </div>
      )}
    </div>
  );
}
