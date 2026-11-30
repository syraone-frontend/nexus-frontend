import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useIntakeSession } from './useIntakeSession';
import { ChatPane } from './ChatPane';
import { redirectWheelToTranscript } from './wheelRedirect';
import { EvidencePane } from './EvidencePane';
import { DimensionPreview } from './DimensionPreview';
import BlueprintSummary from './BlueprintSummary';
import { useIntakeCategories } from '@/constants/intakeCategories';
import { toast } from '@/store/toastStore';
import { translateError } from '@/lib/http';
import './AgentIntake.css';

/**
 * AgentIntake — full-screen 3-pane page shell for the admin intake flow.
 *
 * Layout (from Phase 2 interactive.html):
 *   [left stepper | center chat | right evidence]
 *   [          bottom action bar               ]
 *
 * This component owns the session lifecycle (auto-starts on mount) and
 * wires props down to the three pane components.
 *
 * Routing and sidebar integration: Task 13.
 */
export default function AgentIntake() {
  const { t } = useTranslation('admin');
  const { session, error, pending, start, resume, postTurn, finalize, fetchSuggestions } = useIntakeSession();
  const startedRef = useRef(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showFinalizeConfirm, setShowFinalizeConfirm] = useState(false);
  const [prevCanFinalize, setPrevCanFinalize] = useState(false);
  const finalizeConfirmBtnRef = useRef(null);
  const intakeCategories = useIntakeCategories();

  // Surface mid-session failures (turn / finalize / suggestions). The full-page
  // guard below only covers the initial-load error (error && !session); once a
  // session exists, errors were silently swallowed, so toast them here.
  useEffect(() => {
    if (error && session) {
      toast.error(translateError(error));
    }
  }, [error]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the live session id in the URL. Nothing previously recorded it, so a
  // plain refresh fell through to start() and opened a NEW empty session —
  // the chat history was still on the server but unreachable from the page.
  useEffect(() => {
    if (!session?.id) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('resume') !== session.id) {
      url.searchParams.set('resume', session.id);
      window.history.replaceState({}, '', `${url.pathname}${url.search}`);
    }
  }, [session?.id]);

  // Auto-start on mount — guarded against React 18 StrictMode double-invoke
  useEffect(() => {
    if (!startedRef.current) {
      startedRef.current = true;
      const resumeId = new URLSearchParams(window.location.search).get('resume');
      if (resumeId) {
        resume(resumeId);
      } else {
        start();
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Show DimensionPreview automatically when translation_output becomes available
  useEffect(() => {
    if (session?.translation_output) {
      // Intentional one-way open when output appears; user can still dismiss via onClose.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowPreview(true);
    }
  }, [session?.translation_output]);

  // Auto-fetch per-step suggestions once role title is captured. The backend
  // caches them on the session so this only triggers a real LLM call once
  // per intake.
  const roleTitle = session?.evidence?.role_identity?.role_title;
  const hasSuggestions = session?.suggestions && Object.keys(session.suggestions).length > 0;
  useEffect(() => {
    if (roleTitle && !hasSuggestions) {
      fetchSuggestions();
    }
  }, [roleTitle, hasSuggestions, fetchSuggestions]);

  // Finalize is enabled only during the translation stage while session is in progress
  const canFinalize =
    session?.current_stage === 'translation' &&
    session?.status === 'in_progress';

  // Auto-open the confirm modal the moment the intake becomes finalisable (all
  // questions answered → translation stage). Adjusts state during render on the
  // canFinalize transition (no effect, no cascading render), so it fires once
  // per transition — dismissing the modal doesn't re-trigger it while still
  // finalisable, and it auto-closes if the agent re-opens an earlier stage.
  if (canFinalize !== prevCanFinalize) {
    setPrevCanFinalize(canFinalize);
    setShowFinalizeConfirm(canFinalize);
  }

  // While the modal is open: focus the primary action and close on Escape
  // (unless a finalize request is already in flight).
  useEffect(() => {
    if (!showFinalizeConfirm) return;
    finalizeConfirmBtnRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape' && !pending) setShowFinalizeConfirm(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showFinalizeConfirm, pending]);

  // Stepper state helper
  function stepStatus(catKey) {
    if (!session) return 'pending';
    const evidence = session.evidence ?? {};
    const isCurrent = session.current_stage === catKey;
    if (isCurrent) return 'current';
    const catEvidence = evidence[catKey];
    const hasData =
      catEvidence &&
      Object.values(catEvidence).some((v) => {
        if (v === null || v === undefined) return false;
        if (Array.isArray(v)) return v.length > 0;
        if (typeof v === 'string') return v.trim().length > 0;
        return true;
      });
    return hasData ? 'completed' : 'pending';
  }

  // --- Loading / error guards ---
  if (!session && !error) {
    return (
      <div className="ai-loading" aria-busy="true">
        {t('agentIntake.loading')}
      </div>
    );
  }

  if (error && !session) {
    return (
      <div className="ai-error" role="alert">
        {t('agentIntake.sessionLoadFailed', { message: translateError(error) })}
      </div>
    );
  }

  // ── Finalized: swap in the Assessment Summary view in place of the chat shell ──
  if (session?.blueprint_id) {
    return (
      <BlueprintSummary
        blueprintId={session.blueprint_id}
        evidence={session.evidence ?? {}}
        gateReport={session.gate_report ?? null}
        approved={session.approved ?? null}
        blueprint={session.blueprint ?? null}
        sessionFormId={session.session_form_id ?? null}
      />
    );
  }

  return (
    <div className="ai-shell">
      {/* ── LEFT RAIL — STEPPER ── */}
      <aside className="ai-left-rail" aria-label={t('agentIntake.stepperAriaLabel')}>
        <header className="ai-left-header">
          <nav className="ai-breadcrumb" aria-label={t('agentIntake.breadcrumbAriaLabel')}>
            {t('agentIntake.breadcrumb.admin')}&nbsp;/&nbsp;{t('agentIntake.breadcrumb.createAssessment')}&nbsp;/<br />
            <span className="ai-breadcrumb-active">{t('agentIntake.breadcrumb.agentIntake')}</span>
          </nav>
        </header>
        <nav className="ai-stepper" aria-label={t('agentIntake.stepperAriaCategories')}>
          {intakeCategories.map((cat) => {
            const status = stepStatus(cat.key);
            return (
              <div
                key={cat.key}
                className={`ai-step-item ${status}`}
                aria-current={status === 'current' ? 'step' : undefined}
              >
                <div className="ai-step-icon" aria-hidden="true">
                  {status === 'completed' ? (
                    <span className="ai-step-check">{'\u2713'}</span>
                  ) : (
                    cat.num
                  )}
                </div>
                <div className="ai-step-label">
                  <span className="ai-step-num">{t('agentIntake.stepLabel', { n: cat.num })}</span>
                  <span className="ai-step-name">{cat.name}</span>
                </div>
              </div>
            );
          })}
        </nav>
      </aside>

      {/* ── CENTER PANE — CHAT ── */}
      {/* onWheel: the transcript is the only scrollable child, so a wheel over
          the pinned header/composer/gaps would otherwise scroll nothing. Redirect
          those wheels to the transcript so scrolling works across the column. */}
      <main className="ai-center-pane" onWheel={redirectWheelToTranscript}>
        <ChatPane
          session={session}
          pending={pending}
          onSubmit={postTurn}
          errorMessage={error && session ? translateError(error) : null}
        />
      </main>

      {/* ── RIGHT RAIL — EVIDENCE ── */}
      <aside className="ai-right-rail" aria-label={t('agentIntake.evidenceListAriaLabel')}>
        <EvidencePane
          evidence={session?.evidence ?? {}}
          currentStage={session?.current_stage}
        />
      </aside>

      {/* ── BOTTOM ACTION BAR ── */}
      <footer className="ai-bottom-bar">
        <div className="ai-bar-left">
          {session?.id && (
            <span>{t('agentIntake.actionBar.session', { id: session.id.substring(0, 8).toUpperCase() })}</span>
          )}
        </div>
        <div className="ai-bar-actions">
          {!canFinalize && (
            <span className="ai-btn-note">
              {t('agentIntake.actionBar.finalizeUnavailable')}
            </span>
          )}
          <button
            type="button"
            className="ai-btn ai-btn-primary"
            disabled={!canFinalize || pending}
            onClick={() => setShowFinalizeConfirm(true)}
            aria-haspopup="dialog"
            aria-label={t('agentIntake.actionBar.finalizeAriaLabel')}
          >
            {t('agentIntake.actionBar.finalize')}
          </button>
        </div>
      </footer>

      {/* ── DIMENSION PREVIEW — shown when translation_output exists ── */}
      {showPreview && session?.translation_output && (
        <DimensionPreview
          proposal={session.translation_output}
          onClose={() => setShowPreview(false)}
        />
      )}

      {/* ── FINALIZE CONFIRM MODAL — pops once the intake is ready to finalise ── */}
      {showFinalizeConfirm && (
        <>
          <div
            className="ai-dim-backdrop"
            onClick={() => { if (!pending) setShowFinalizeConfirm(false); }}
            aria-hidden="true"
          />
          <div
            className="ai-finalize-modal"
            role="dialog"
            aria-modal="true"
            aria-label={t('agentIntake.actionBar.finalizeModal.dialogAriaLabel')}
            aria-labelledby="ai-finalize-title"
            aria-describedby="ai-finalize-body"
          >
            <span className="ai-finalize-eyebrow">
              {t('agentIntake.actionBar.finalizeModal.eyebrow')}
            </span>
            <h2 id="ai-finalize-title" className="ai-finalize-title">
              {t('agentIntake.actionBar.finalizeModal.title')}
            </h2>
            <p id="ai-finalize-body" className="ai-finalize-body">
              {t('agentIntake.actionBar.finalizeModal.body')}
            </p>

            {error && (
              <div className="ai-finalize-error" role="alert">
                {translateError(error)}
              </div>
            )}

            <div className="ai-finalize-actions">
              {/* "Keep editing" button removed for now — modal is still
                  dismissible via Escape or backdrop click. */}
              <button
                ref={finalizeConfirmBtnRef}
                type="button"
                className="ai-btn ai-btn-primary"
                disabled={pending}
                onClick={finalize}
                aria-label={t('agentIntake.actionBar.finalizeAriaLabel')}
              >
                {pending
                  ? t('agentIntake.actionBar.finalizeModal.finalising')
                  : t('agentIntake.actionBar.finalizeModal.confirm')}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
