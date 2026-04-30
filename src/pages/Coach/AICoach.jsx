/**
 * AICoach.jsx
 * Minimal AI Coach interface — contextual chat about a specific report.
 * Route: /coach
 */
import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/http';

const SUGGESTED_QUESTIONS = [
  'What are my strengths?',
  'What are my biggest blind spots?',
  'How should I approach my next decision?',
  'Am I ready for leadership?',
  'What is my burnout risk?',
  'How do I learn best?',
  'What does my future look like in 12 months?',
];

export default function AICoach() {
  const { t } = useTranslation('reports');
  // TODO(i18n): Suggested questions, chat affordances, and assistant copy remain in English.
  const { user } = useAuth();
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
        for (const s of sessions) {
          try {
            const r = await api.get(`/reports/session/${s.id}`);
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
  }, [user?.id]);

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
        text: `Sorry — I couldn't answer that (${err.response?.data?.detail || err.message}).`,
        error: true,
      }]);
    }
    setLoading(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 128px)' }}>
      {/* Header */}
      <div className="glass-card p-6 mb-4 animate-fade-in">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              {t('coach.title')}
            </h1>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
              Ask questions about your assessment. I read the engines and respond with your actual values.
            </p>
          </div>
          {reports.length > 0 && (
            <select
              value={reportId || ''}
              onChange={(e) => setReportId(e.target.value)}
              style={{
                background: 'var(--nr-bg)',
                boxShadow: 'var(--nr-pressed-sm)',
                border: 'none',
                borderRadius: 999,
                padding: '10px 16px',
                fontSize: 12,
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-mono)',
                letterSpacing: '0.04em',
                minWidth: 260,
              }}
            >
              {reports.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.audience_type} · {new Date(r.generated_at).toLocaleDateString()}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Conversation */}
      <div
        ref={scrollRef}
        className="glass-card p-6 animate-fade-in"
        style={{ flex: 1, overflowY: 'auto', minHeight: 300 }}
      >
        {loadingReports ? (
          <div className="text-center py-12" style={{ color: 'var(--text-faint)' }}>
            Loading your reports…
          </div>
        ) : reports.length === 0 ? (
          <div className="text-center py-12" style={{ color: 'var(--text-faint)' }}>
            No reports available yet. Complete an assessment to chat with your coach.
          </div>
        ) : messages.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 12px' }}>
            <div
              style={{
                width: 80,
                height: 80,
                margin: '0 auto 20px',
                borderRadius: 24,
                background: 'linear-gradient(135deg, #5DE0D1, #2DB4A5)',
                display: 'grid',
                placeItems: 'center',
                color: '#fff',
                fontSize: 36,
                fontWeight: 700,
                boxShadow: '-6px -6px 16px rgba(255,255,255,0.85), 8px 8px 18px rgba(45,180,165,0.35), inset 2px 2px 4px rgba(255,255,255,0.4)',
              }}
            >
              ⬡
            </div>
            <h2 className="text-lg font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>
              Ask me anything about your profile
            </h2>
            <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
              I reference your actual engine data — not generic advice.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', maxWidth: 720, margin: '0 auto' }}>
              {SUGGESTED_QUESTIONS.map((q, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => send(q)}
                  style={{
                    background: 'var(--nr-bg)',
                    boxShadow: 'var(--nr-raised-sm)',
                    border: 'none',
                    borderRadius: 999,
                    padding: '10px 18px',
                    fontSize: 12,
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.boxShadow = 'var(--nr-raised)'; e.currentTarget.style.color = 'var(--primary)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.boxShadow = 'var(--nr-raised-sm)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {messages.map((m, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start',
                }}
              >
                <div
                  style={{
                    maxWidth: '78%',
                    padding: '14px 20px',
                    borderRadius: 18,
                    background: m.role === 'user' ? 'linear-gradient(135deg, #5DE0D1, #2DB4A5)' : 'var(--nr-bg)',
                    color: m.role === 'user' ? '#fff' : 'var(--text-primary)',
                    boxShadow: m.role === 'user'
                      ? '-3px -3px 8px rgba(255,255,255,0.8), 4px 4px 10px rgba(45,180,165,0.3)'
                      : 'var(--nr-raised-sm)',
                    fontSize: 14,
                    lineHeight: 1.55,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {m.text.split('**').map((part, j) => (j % 2 === 1 ? <strong key={j}>{part}</strong> : part))}
                  {m.references && m.references.length > 0 && (
                    <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--divider)', fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                      Drew from: {m.references.join(', ')}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                <div style={{ padding: '12px 18px', borderRadius: 18, background: 'var(--nr-bg)', boxShadow: 'var(--nr-raised-sm)', color: 'var(--text-faint)', fontSize: 13 }}>
                  Thinking…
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
            placeholder="Ask about your profile…"
            style={{
              flex: 1,
              background: 'var(--nr-bg)',
              border: 'none',
              borderRadius: 999,
              padding: '14px 22px',
              fontSize: 14,
              color: 'var(--text-primary)',
              boxShadow: 'var(--nr-pressed-sm)',
              outline: 'none',
            }}
          />
          <button
            type="button"
            onClick={() => send()}
            disabled={!question.trim() || loading}
            style={{
              background: 'linear-gradient(135deg, #5DE0D1, #2DB4A5)',
              color: '#fff',
              border: 'none',
              borderRadius: 999,
              padding: '0 28px',
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              cursor: question.trim() && !loading ? 'pointer' : 'not-allowed',
              opacity: question.trim() && !loading ? 1 : 0.5,
              boxShadow: '-3px -3px 8px rgba(255,255,255,0.85), 4px 4px 12px rgba(45,180,165,0.4), inset 1px 1px 2px rgba(255,255,255,0.4)',
              transition: 'all 0.2s',
            }}
          >
            Send →
          </button>
        </div>
      )}
    </div>
  );
}
