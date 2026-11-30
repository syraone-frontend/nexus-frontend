import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { normalizeLanguage } from '@/api/userPreferences';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import ItemRenderer from '@/components/assessment/ItemRenderer';
import { useTheme } from '@/hooks/useTheme';
import ConsentScreen from './ConsentScreen';
import CompletionScreen from './CompletionScreen';
import { savedResponses, formatResponses } from './savedResponses';

// Index of the module a /next-module payload describes
const moduleIndexOf = (data) => data.module_index ?? (data.module?.sequence_position ?? 0);

export default function AssessmentShell() {
  const { t, i18n } = useTranslation('assessment');
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const isRtl = i18n.dir() === 'rtl';

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [consentGiven, setConsentGiven] = useState(false);
  const [consentSubmitting, setConsentSubmitting] = useState(false);

  const [currentItems, setCurrentItems] = useState([]);
  const [moduleInfo, setModuleInfo] = useState(null);
  const [currentItemIndex, setCurrentItemIndex] = useState(0);
  const [responses, setResponses] = useState({});
  const [isCompleted, setIsCompleted] = useState(false);

  const itemStartTime = useRef(Date.now());

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [pausing, setPausing] = useState(false);

  // Retry bookkeeping for handleSubmitModule, keyed by module index.
  // /responses may be re-posted safely, but /advance-module moves one module
  // per call, so an advance whose outcome is unknown is checked before retrying.
  const responsesSavedFor = useRef(null);
  const advancePendingFor = useRef(null);

  const [, setProgress] = useState(null);

  const loadSession = useCallback(async () => {
    try {
      setLoading(true);
      const progressResp = await api.get(`/sessions/${sessionId}/progress`);
      const progressData = progressResp.data;
      setProgress(progressData);
      setSession(progressData);

      if (progressData.consent_given) {
        setConsentGiven(true);
      }

      if (progressData.status === 'completed') {
        setIsCompleted(true);
      }
    } catch (err) {
      setError(translateError(err) || t('errors.loadSession'));
    } finally {
      setLoading(false);
    }
  }, [sessionId, t]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const loadModule = useCallback(async () => {
    if (!consentGiven || isCompleted) return;
    try {
      setLoading(true);
      if (session?.status === 'paused') {
        try {
          await api.put(`/sessions/${sessionId}/resume`);
        } catch {
          // The session may already be active — resumed in another tab, or by an
          // earlier loadModule whose result was never written back to local
          // state. The API answers "Can only resume paused sessions", which is
          // not a candidate-facing failure: let next-module decide instead of
          // replacing the whole assessment with an error screen.
        }
        // Reflect the resume locally so finishing a module (which calls
        // loadModule again) does not retry a resume that is no longer valid.
        setSession((prev) => (prev ? { ...prev, status: 'in_progress' } : prev));
      }

      const resp = await api.get(`/sessions/${sessionId}/next-module`);
      const data = resp.data;

      if (data.completed) {
        const reportLanguage = normalizeLanguage(localStorage.getItem('lang') || i18n.language);
        await api.put(`/sessions/${sessionId}/complete?language=${reportLanguage}`);
        setIsCompleted(true);
      } else {
        setCurrentItems(data.items || []);
        setModuleInfo({
          name: typeof data.module === 'string' ? data.module : (data.module?.module_code || data.module?.name || 'Module'),
          index: moduleIndexOf(data),
          total: data.total_modules ?? 0,
        });
        // Items answered before a pause come back flagged `answered` (the
        // server keeps the value). Count them as done and resume at the
        // first unanswered one instead of restarting the module at Q1.
        const items = data.items || [];
        const saved = savedResponses(items);
        const firstOpen = items.findIndex((it) => !it.answered);
        setCurrentItemIndex(firstOpen > 0 ? firstOpen : 0);
        setResponses(saved);
        itemStartTime.current = Date.now();
      }

      const progressResp = await api.get(`/sessions/${sessionId}/progress`);
      setProgress(progressResp.data);
    } catch (err) {
      setError(translateError(err) || t('errors.loadModule'));
    } finally {
      setLoading(false);
    }
  }, [consentGiven, isCompleted, session?.status, sessionId, t, i18n.language]);

  useEffect(() => {
    if (consentGiven && !isCompleted) {
      loadModule();
    }
  }, [consentGiven]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleConsent = async (given) => {
    try {
      setConsentSubmitting(true);
      await api.post(`/sessions/${sessionId}/consent`, {
        use_case: session?.use_case || 'selection',
        consent_given: given,
      });
      setConsentGiven(true);
    } catch (err) {
      setError(translateError(err) || t('errors.recordConsent'));
    } finally {
      setConsentSubmitting(false);
    }
  };

  const handleResponseChange = (responseValue) => {
    const currentItem = currentItems[currentItemIndex];
    if (!currentItem) return;

    const elapsedMs = Date.now() - itemStartTime.current;

    setResponses((prev) => ({
      ...prev,
      [currentItem.item_id]: {
        value: responseValue,
        response_time_ms: elapsedMs,
      },
    }));
  };

  const goToNextItem = () => {
    if (currentItemIndex < currentItems.length - 1) {
      setCurrentItemIndex((prev) => prev + 1);
      itemStartTime.current = Date.now();
    }
  };

  const goToPrevItem = () => {
    if (currentItemIndex > 0) {
      setCurrentItemIndex((prev) => prev - 1);
      itemStartTime.current = Date.now();
    }
  };

  const allAnswered = currentItems.length > 0 && currentItems.every((item) => responses[item.item_id]);

  const handleSubmitModule = async () => {
    if (submitting) return;
    const moduleIdx = moduleInfo?.index;
    try {
      setSubmitting(true);
      setSubmitError(null);

      if (responsesSavedFor.current !== moduleIdx) {
        const formattedResponses = formatResponses(currentItems, responses);

        try {
          await api.post(`/sessions/${sessionId}/responses`, {
            responses: formattedResponses,
          });
        } catch (err) {
          // A retry after the final answer already completed the session
          if (err?.response?.data?.error_code === 'SESSION_NOT_ACCEPTING_RESPONSES') {
            const progressResp = await api.get(`/sessions/${sessionId}/progress`);
            if (progressResp.data?.status === 'completed') {
              setIsCompleted(true);
              return;
            }
          }
          throw err;
        }
        responsesSavedFor.current = moduleIdx;
      }

      if (advancePendingFor.current === moduleIdx) {
        // The previous advance failed without a usable answer (e.g. a timeout)
        // and may still have gone through; advance only if we haven't moved.
        const { data } = await api.get(`/sessions/${sessionId}/next-module`);
        if (!data.completed && moduleIndexOf(data) === moduleIdx) {
          await api.post(`/sessions/${sessionId}/advance-module`);
        }
      } else {
        advancePendingFor.current = moduleIdx;
        await api.post(`/sessions/${sessionId}/advance-module`);
      }
      advancePendingFor.current = null;

      await loadModule();
    } catch (err) {
      // Keep the module on screen; answers stay in memory for the retry
      setSubmitError(translateError(err) || t('errors.submitResponses'));
    } finally {
      setSubmitting(false);
    }
  };

  const retryLoad = () => {
    setError(null);
    if (consentGiven) loadModule();
    else loadSession();
  };

  const handlePause = async () => {
    try {
      setPausing(true);
      setSubmitError(null);
      // Answers lived only in memory until the module was submitted, so a
      // pause threw them away. Save what's answered first.
      const answered = formatResponses(currentItems, responses);
      if (answered.length > 0) {
        try {
          await api.post(`/sessions/${sessionId}/responses`, { responses: answered });
        } catch (err) {
          setSubmitError(translateError(err) || t('errors.submitResponses'));
          return;
        }
      }
      await api.put(`/sessions/${sessionId}/pause`);
      navigate('/dashboard');
    } catch (err) {
      setError(translateError(err) || t('errors.pauseSession'));
    } finally {
      setPausing(false);
    }
  };

  // --- Render ---

  // The page follows the global theme (light by default); the toggle lives in
  // the header because this route has no AppLayout topbar.
  const isDark = theme === 'dark';
  const themeLabel = isDark
    ? t('admin:appLayout.actions.switchToLightTheme')
    : t('admin:appLayout.actions.switchToDarkTheme');
  const themeTitle = isDark
    ? t('admin:appLayout.actions.lightMode')
    : t('admin:appLayout.actions.darkMode');

  if (loading && !session) {
    return (
      <div className={SCREEN}>
        <div className="min-h-screen flex items-center justify-center px-4">
          <div className="text-center">
            <Spinner />
            <p className="text-sm text-[var(--sy-muted)]">{t('shell.loading')}</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={SCREEN}>
        <div className="min-h-screen flex items-center justify-center px-4">
          <div className="glass-card max-w-md w-full p-6 text-center space-y-5">
            <p className="flex items-center justify-center gap-2 text-[15px] font-semibold text-[var(--sy-text)]">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[var(--sy-tomato)]" />
              {error}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={retryLoad} className={INK_PILL}>
                {t('shell.retry')}
              </Button>
              <Button variant="outline" onClick={() => navigate('/dashboard')} className={GHOST_PILL}>
                {t('shell.returnToDashboard')}
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isCompleted) {
    return (
      <div className={SCREEN}>
        <CompletionScreen sessionId={sessionId} useCase={session?.use_case} />
      </div>
    );
  }

  if (!consentGiven) {
    return (
      <div className={SCREEN}>
        <ConsentScreen
          useCase={session?.use_case || 'selection'}
          candidateName={session?.candidate_first_name || session?.candidate_full_name || ''}
          onConsent={handleConsent}
          isSubmitting={consentSubmitting}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className={SCREEN}>
        <div className="min-h-screen flex items-center justify-center px-4">
          <div className="text-center">
            <Spinner />
            <p className="text-sm text-[var(--sy-muted)]">{t('shell.loadingNextSection')}</p>
          </div>
        </div>
      </div>
    );
  }

  const currentItem = currentItems[currentItemIndex];
  const currentResponse = currentItem ? responses[currentItem.item_id] : null;
  const isLastItem = currentItemIndex === currentItems.length - 1;
  const answeredCount = Object.keys(responses).length;
  const answeredRatio = currentItems.length > 0 ? Math.min(1, answeredCount / currentItems.length) : 0;

  return (
    <div className={SCREEN}>
      {/* Top bar */}
      <header className="sticky top-0 z-10 px-3 sm:px-5 pt-3 pb-2 flex items-center justify-between gap-3 bg-[color-mix(in_srgb,var(--sy-bg)_78%,transparent)] border-b border-[var(--sy-line)]">
        {/* Phones: the module badge drops under the greeting so the title gets
            the full width (a squeezed RTL title clipped inside the Latin name). */}
        <div className="flex min-w-0 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-3">
          <h1 className="max-w-full truncate text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)]">
            {session?.candidate_first_name
              ? t('shell.titleGreeting', { name: session.candidate_first_name })
              : t('shell.title')}
          </h1>
          {moduleInfo && (
            <Badge
              variant="secondary"
              className="shrink-0 rounded-full border-0 bg-[var(--sy-well)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--sy-text)] tabular-nums"
            >
              {t('shell.moduleBadge', { current: moduleInfo.index + 1, total: moduleInfo.total })}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeTitle}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--sy-rim)] bg-[var(--sy-glass-2)] text-[var(--sy-text)] shadow-[var(--sy-shadow)] transition-colors hover:bg-[var(--sy-glass-3)] cursor-pointer"
          >
            {isDark ? <SunIcon /> : <MoonIcon />}
          </button>
          <Button variant="outline" onClick={handlePause} disabled={pausing} className={GHOST_PILL}>
            {pausing ? t('shell.pausing') : t('shell.pause')}
          </Button>
        </div>
      </header>

      {/* Progress */}
      <div className="pt-3 pb-1">
        {/* Same box as <main> below so the meter lines up with the item pane */}
        <div className="max-w-2xl mx-auto px-3 sm:px-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-2 text-[12.5px]">
            {/* This row sits on the bare mesh (no glass), where --sy-muted drops
                under 4.5:1 on the peach blob: text colour, hierarchy by weight. */}
            <span className="section-label text-[var(--sy-text)]!">{moduleInfo?.name}</span>
            <span className="font-medium text-[var(--sy-text)] tabular-nums">
              <span className="font-bold">{currentItemIndex + 1}</span>{' '}
              <span>/ {currentItems.length}</span> — {t('shell.answeredCounter', { answered: answeredCount, total: currentItems.length })}
            </span>
          </div>
          {/* 8px pill meter: the fill scales on X from the reading-start edge (never animate width) */}
          <div className="h-2 w-full rounded-full bg-[var(--sy-well)] overflow-hidden" aria-hidden="true">
            <div
              className="h-full w-full rounded-full bg-[var(--sy-pine-line)] transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
              style={{ transform: `scaleX(${answeredRatio})`, transformOrigin: isRtl ? 'right' : 'left' }}
            />
          </div>
        </div>
      </div>

      {/* Item content: one question per screen */}
      <main className="max-w-2xl mx-auto px-3 sm:px-5 pt-6 pb-12">
        {currentItem && (
          <div className="mb-3 text-[12.5px] font-semibold text-[var(--sy-text)] tabular-nums">
            {/* No item codes: candidates never see item identifiers (PRD §4.2 exposure controls) */}
            {t('shell.questionCounter', { current: currentItemIndex + 1, total: currentItems.length })}
          </div>
        )}

        {currentItem && (
          <ItemRenderer
            item={currentItem}
            value={currentResponse?.value || null}
            onChange={handleResponseChange}
          />
        )}

        {submitError && (
          <div
            role="alert"
            className="mt-8 rounded-[14px] border border-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)] bg-[color-mix(in_srgb,var(--sy-tomato)_8%,transparent)] p-4 text-sm"
          >
            <p className="flex items-center gap-2 font-semibold text-[var(--sy-text)]">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[var(--sy-tomato)]" />
              {submitError}
            </p>
            <p className="text-[var(--sy-muted)] mt-1">{t('errors.submitRetryHint')}</p>
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between gap-3 mt-8">
          <Button
            variant="outline"
            onClick={goToPrevItem}
            disabled={currentItemIndex === 0}
            className={GHOST_PILL}
          >
            {t('navigation.previous')}
          </Button>

          <div className="flex gap-2">
            {isLastItem && allAnswered ? (
              <Button
                onClick={handleSubmitModule}
                disabled={submitting}
                className={INK_PILL}
              >
                {submitting ? t('navigation.submitting') : t('navigation.nextSection')}
              </Button>
            ) : (
              <Button
                onClick={goToNextItem}
                disabled={!currentResponse || isLastItem}
                className={INK_PILL}
              >
                {t('navigation.next')}
              </Button>
            )}
          </div>
        </div>

        {/* Item dots navigation: each dot sits in a full-height hit target */}
        <div className="flex justify-center mt-6 flex-wrap">
          {currentItems.map((item, idx) => (
            <button
              key={item.item_id}
              type="button"
              onClick={() => {
                setCurrentItemIndex(idx);
                itemStartTime.current = Date.now();
              }}
              className="group inline-flex h-11 min-w-7 items-center justify-center rounded-full cursor-pointer [@media(pointer:coarse)]:min-w-11"
              title={
                responses[item.item_id]
                  ? t('shell.itemDotTitleAnswered', { index: idx + 1 })
                  : t('shell.itemDotTitle', { index: idx + 1 })
              }
            >
              <span
                aria-hidden="true"
                className={`block h-2 rounded-full transition-colors
                  ${idx === currentItemIndex
                    ? 'w-5 bg-[var(--sy-ink)]'
                    : responses[item.item_id]
                      ? 'w-2 bg-[var(--sy-pine-line)] group-hover:bg-[var(--sy-text)]'
                      : 'w-2 bg-[var(--sy-line-2)] group-hover:bg-[var(--sy-muted)]'
                  }`}
              />
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}

// Page frame: transparent so the app mesh shows through; text from tokens.
// `relative z-[1]` lifts the page above the fixed mesh (.sy-mesh is a
// positioned z-index:0 sibling inside #root, so unpositioned content painted
// *under* its blurred blobs: the Next button and the progress labels came out
// washed, the ink pill read as disabled).
const SCREEN = 'relative z-[1] min-h-screen text-[var(--sy-text)]';

// Primary (one per area) and secondary pills, DESIGN §9.1.
const INK_PILL = 'h-11 rounded-full px-6 border-transparent bg-[var(--sy-ink)] text-[var(--sy-on-ink)] text-[13.5px] font-semibold hover:bg-[var(--sy-ink)] hover:brightness-[1.15] dark:hover:brightness-[.92] disabled:opacity-45';
const GHOST_PILL = 'h-11 rounded-full px-5 border border-[var(--sy-line-2)] bg-[var(--sy-glass)] text-[var(--sy-text)] text-[13.5px] font-semibold hover:bg-[var(--sy-glass-2)] hover:text-[var(--sy-text)] disabled:opacity-45';

function Spinner() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto mb-4 h-10 w-10 rounded-full border-2 border-[var(--sy-line-2)] border-t-[var(--sy-ink)] animate-spin motion-reduce:animate-none"
    />
  );
}

function SunIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}
