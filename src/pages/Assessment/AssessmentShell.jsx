import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { normalizeLanguage } from '@/api/userPreferences';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import ItemRenderer from '@/components/assessment/ItemRenderer';
import ConsentScreen from './ConsentScreen';
import CompletionScreen from './CompletionScreen';
import { savedResponses, formatResponses } from './savedResponses';

// Index of the module a /next-module payload describes
const moduleIndexOf = (data) => data.module_index ?? (data.module?.sequence_position ?? 0);

export default function AssessmentShell() {
  const { t, i18n } = useTranslation('assessment');
  const { sessionId } = useParams();
  const navigate = useNavigate();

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

  if (loading && !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--surface-base)]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#2DB4A5] mx-auto mb-4" />
          <p className="text-sm text-[var(--text-faint)]">{t('shell.loading')}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--surface-base)]">
        <div className="max-w-md text-center space-y-4">
          <p className="text-rose-400 font-medium">{error}</p>
          <div className="flex justify-center gap-2">
            <Button onClick={retryLoad} className="bg-[#2DB4A5] text-white hover:bg-[#1A968A] font-semibold">
              {t('shell.retry')}
            </Button>
            <Button variant="outline" onClick={() => navigate('/dashboard')} className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent">
              {t('shell.returnToDashboard')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (isCompleted) {
    return (
      <div className="min-h-screen bg-[var(--surface-base)]">
        <CompletionScreen sessionId={sessionId} useCase={session?.use_case} />
      </div>
    );
  }

  if (!consentGiven) {
    return (
      <div className="min-h-screen bg-[var(--surface-base)]">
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
      <div className="min-h-screen flex items-center justify-center bg-[var(--surface-base)]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#2DB4A5] mx-auto mb-4" />
          <p className="text-sm text-[var(--text-faint)]">{t('shell.loadingNextSection')}</p>
        </div>
      </div>
    );
  }

  const currentItem = currentItems[currentItemIndex];
  const currentResponse = currentItem ? responses[currentItem.item_id] : null;
  const isLastItem = currentItemIndex === currentItems.length - 1;
  const answeredCount = Object.keys(responses).length;

  return (
    <div className="min-h-screen bg-[var(--surface-base)]">
      {/* Top bar */}
      <header className="sticky top-0 z-10 bg-[var(--surface-base)]/80 backdrop-blur-xl border-b border-[var(--divider)] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-semibold text-[var(--text-primary)]">
            {session?.candidate_first_name
              ? t('shell.titleGreeting', { name: session.candidate_first_name })
              : t('shell.title')}
          </h1>
          {moduleInfo && (
            <Badge variant="secondary">
              {t('shell.moduleBadge', { current: moduleInfo.index + 1, total: moduleInfo.total })}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handlePause} disabled={pausing} className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent">
            {pausing ? t('shell.pausing') : t('shell.pause')}
          </Button>
        </div>
      </header>

      {/* Progress bar */}
      <div className="bg-[var(--surface-base)] border-b border-[var(--divider)] px-4 py-2">
        <div className="flex items-center justify-between text-xs text-[var(--text-faint)] mb-1">
          <span className="uppercase tracking-widest text-[#2DB4A5] font-medium">
            {moduleInfo?.name}
          </span>
          <span><span className="text-[#2DB4A5]">{currentItemIndex + 1}</span> <span className="text-[var(--text-muted)]">/ {currentItems.length}</span> — {t('shell.answeredCounter', { answered: answeredCount, total: currentItems.length })}</span>
        </div>
        <div className="w-full h-1.5 bg-transparent rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#2DB4A5] to-[#1A968A] rounded-full transition-all duration-300"
            style={{ width: `${currentItems.length > 0 ? (answeredCount / currentItems.length) * 100 : 0}%` }}
          />
        </div>
      </div>

      {/* Item content */}
      <div className="max-w-2xl mx-auto px-4 py-8">
        {currentItem && (
          <div className="mb-4 text-xs text-[var(--text-faint)]">
            {t('shell.questionCounter', { current: currentItemIndex + 1, total: currentItems.length })}
            {currentItem.item_code && (
              <span className="ml-2 font-mono opacity-50">{currentItem.item_code}</span>
            )}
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
          <div role="alert" className="mt-8 rounded-lg border border-rose-400/30 bg-rose-400/[0.05] p-3 text-sm">
            <p className="text-rose-400 font-medium">{submitError}</p>
            <p className="text-[var(--text-muted)] mt-1">{t('errors.submitRetryHint')}</p>
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between mt-8">
          <Button
            variant="outline"
            onClick={goToPrevItem}
            disabled={currentItemIndex === 0}
            className="border-[#2DB4A5]/30 text-[#2DB4A5] hover:text-[var(--text-primary)] hover:bg-[#2DB4A5]/10"
          >
            {t('navigation.previous')}
          </Button>

          <div className="flex gap-2">
            {isLastItem && allAnswered ? (
              <Button
                onClick={handleSubmitModule}
                disabled={submitting}
                className="bg-[#2DB4A5] text-white hover:bg-[#1A968A] font-semibold"
              >
                {submitting ? t('navigation.submitting') : t('navigation.nextSection')}
              </Button>
            ) : (
              <Button
                onClick={goToNextItem}
                disabled={!currentResponse || isLastItem}
                className="bg-[#2DB4A5] text-white hover:bg-[#1A968A] font-semibold"
              >
                {t('navigation.next')}
              </Button>
            )}
          </div>
        </div>

        {/* Item dots navigation */}
        <div className="flex justify-center gap-1.5 mt-6 flex-wrap">
          {currentItems.map((item, idx) => (
            <button
              key={item.item_id}
              type="button"
              onClick={() => {
                setCurrentItemIndex(idx);
                itemStartTime.current = Date.now();
              }}
              className={`w-2.5 h-2.5 rounded-full transition-all cursor-pointer
                ${idx === currentItemIndex
                  ? 'bg-[#2DB4A5] scale-125 shadow-[0_0_6px_rgba(45,180,165,0.6)]'
                  : responses[item.item_id]
                    ? 'bg-[#2DB4A5]/40'
                    : 'bg-white/[0.1]'
                }`}
              title={
                responses[item.item_id]
                  ? t('shell.itemDotTitleAnswered', { index: idx + 1 })
                  : t('shell.itemDotTitle', { index: idx + 1 })
              }
            />
          ))}
        </div>
      </div>
    </div>
  );
}
