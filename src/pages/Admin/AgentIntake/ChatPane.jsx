import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { glossaryLabel } from '@/i18n/enumLabel';
import { useIntakeCategories } from '@/constants/intakeCategories';

// A bubble's reading direction follows its OWN content, not the current UI
// language — otherwise switching languages mid-chat leaves stale-language
// bubbles rendered (and garbled) in the wrong direction.
const ARABIC_RE = /[؀-ۿ]/;
function bubbleDir(content) {
  return ARABIC_RE.test(content || '') ? 'rtl' : 'ltr';
}

/**
 * ChatPane — center column of the Agent Intake flow.
 *
 * Props:
 *   session  — full session object (turns[], current_stage, id, …)
 *   pending  — boolean; true while an API call is in-flight
 *   onSubmit — (message: string) => void
 *
 * Styling classes are defined in AgentIntake.css (scoped under .ai-shell).
 */
export function ChatPane({ session, pending, onSubmit, errorMessage = null }) {
  // A finalized/abandoned intake refuses new turns (400 INTAKE_SESSION_CLOSED),
  // so the composer must say so rather than accept input it cannot deliver —
  // typing into a live-looking box and getting nothing back is what "clicking
  // to edit after finishing does not respond" looked like (NEXUS-23).
  const closed = !!session?.status && session.status !== 'in_progress';
  const { t } = useTranslation(['admin', 'glossary']);
  const [draft, setDraft] = useState('');
  const transcriptRef = useRef(null);
  // Whether the transcript should stick to the bottom on new content. Starts
  // true (fresh chat is at the bottom); flips to false once the user scrolls up
  // to read history, so incoming turns don't yank their view back down.
  const stickToBottomRef = useRef(true);
  const intakeCategories = useIntakeCategories();

  const handleTranscriptScroll = () => {
    const el = transcriptRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 80;
  };

  // Keep the newest turn in view ONLY when the user is already at the bottom.
  // The scroll is contained to the transcript element, so the page never moves.
  useEffect(() => {
    const el = transcriptRef.current;
    if (el && stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [session?.turns?.length, pending]);

  const currentCategory = intakeCategories.find(
    (c) => c.key === session?.current_stage
  );

  const handleSend = () => {
    const msg = draft.trim();
    if (!msg || pending || closed) return;
    setDraft('');
    // A failed turn (502, 409 INTAKE_TURN_IN_PROGRESS...) used to drop the
    // typed text with nothing on screen: put it back so Send retries it.
    Promise.resolve(onSubmit(msg)).then((ok) => {
      if (ok === false) setDraft((cur) => cur || msg);
    });
  };

  const handleKeyDown = (e) => {
    // Enter sends; Shift+Enter inserts a newline. (IME composition guarded so
    // Enter that confirms a candidate, e.g. Arabic/Asian input, doesn't submit.)
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  // Compute rows (1–5) from newline count in draft
  const rows = Math.min(5, Math.max(1, (draft.match(/\n/g) || []).length + 1));

  const turns = session?.turns ?? [];

  return (
    <>
      {/* Center header */}
      <header className="ai-center-header">
        <div className="ai-center-header-left">
          <h1 className="ai-center-title">{t('agentIntake.chat.title')}</h1>
          <p className="ai-center-subtitle">
            {currentCategory
              ? t('agentIntake.chat.stepSubtitle', { num: currentCategory.num, name: currentCategory.name })
              : session?.current_stage ?? t('agentIntake.chat.initialising')}
          </p>
        </div>
        <div className="ai-center-header-meta">
          {session?.id && (
            <span className="ai-session-id">
              {t('agentIntake.chat.session', { id: session.id.substring(0, 8).toUpperCase() })}
            </span>
          )}
          <div className="ai-status-dot" title={t('agentIntake.chat.activeSession')} aria-hidden="true" />
        </div>
      </header>

      {/* Transcript */}
      <div
        ref={transcriptRef}
        className="ai-transcript"
        role="log"
        aria-live="polite"
        aria-label={t('agentIntake.transcriptAriaLabel')}
        aria-atomic="false"
        onScroll={handleTranscriptScroll}
      >
        {turns.filter((turn) => turn.content && turn.content.trim()).map((turn) => {
          const isAgent = turn.role === 'assistant';
          return (
            <div
              key={turn.turn_index}
              className={`ai-turn ${isAgent ? 'agent' : 'admin'}`}
            >
              <span className="ai-turn-label">
                {isAgent ? t('agentIntake.chat.agent') : t('agentIntake.chat.admin')}
              </span>
              <div className="ai-bubble" dir={bubbleDir(turn.content)}>
                {/* Preserve line-breaks from the agent's multi-paragraph responses */}
                {turn.content.split('\n\n').map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
              {turn.stage && (
                <span className="ai-turn-meta">{glossaryLabel(t, 'intakeCategory', turn.stage)}</span>
              )}
            </div>
          );
        })}

        {/* Three-dot typing indicator while pending */}
        {pending && (
          <div className="ai-typing-indicator" aria-label={t('agentIntake.chat.typing')}>
            <span className="ai-typing-dot" />
            <span className="ai-typing-dot" />
            <span className="ai-typing-dot" />
          </div>
        )}
      </div>

      {/* Suggestion chip for the current step (one-click paste) */}
      {(() => {
        const stage = session?.current_stage;
        const sug = stage && session?.suggestions?.[stage];
        if (!sug || stage === 'role_identity') return null;
        return (
          <div className="ai-suggestion-wrap">
            <div className="ai-suggestion-label">{t('agentIntake.chat.suggestionLabel', { name: currentCategory?.name || stage })}</div>
            <button
              type="button"
              className="ai-suggestion-card"
              onClick={() => setDraft(sug)}
              disabled={pending}
              title={t('agentIntake.chat.suggestionTitle')}
            >
              <span className="ai-suggestion-text">{sug}</span>
              <span className="ai-suggestion-cta">{t('agentIntake.chat.suggestionCta')}</span>
            </button>
          </div>
        );
      })()}

      {/* Composer */}
      <div className="ai-composer-wrap">
        <label htmlFor="ai-composer-input" className="ai-visually-hidden">
          {t('agentIntake.chat.responseLabel')}
        </label>
        <div className="ai-composer">
          <textarea
            id="ai-composer-input"
            className="ai-composer-input"
            placeholder={t('agentIntake.chat.placeholder')}
            autoComplete="off"
            spellCheck
            rows={rows}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-multiline="true"
            disabled={closed}
          />
          <button
            type="button"
            className="ai-composer-send"
            aria-label={t('agentIntake.chat.sendAriaLabel')}
            disabled={closed || pending || !draft.trim()}
            onClick={handleSend}
          >
            {t('agentIntake.chat.send')}
          </button>
        </div>
        {errorMessage && !pending && (
          <p className="ai-composer-error" role="alert" style={{ color: 'var(--danger, #C94D49)', fontSize: 12, margin: '6px 0 0' }}>
            {errorMessage}
          </p>
        )}
        <p className="ai-composer-hint">
          {closed ? t('agentIntake.chat.sessionClosed') : t('agentIntake.chat.sendHint')}
        </p>
      </div>
    </>
  );
}

export default ChatPane;
