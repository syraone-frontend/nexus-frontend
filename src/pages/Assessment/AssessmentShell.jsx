import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import ItemRenderer from '@/components/assessment/ItemRenderer';
import ConsentScreen from './ConsentScreen';
import CompletionScreen from './CompletionScreen';

export default function AssessmentShell() {
  const { sessionId } = useParams();
  const navigate = useNavigate();

  // Session state
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Consent state
  const [consentGiven, setConsentGiven] = useState(false);
  const [consentSubmitting, setConsentSubmitting] = useState(false);

  // Module/item state
  const [currentItems, setCurrentItems] = useState([]);
  const [moduleInfo, setModuleInfo] = useState(null);
  const [currentItemIndex, setCurrentItemIndex] = useState(0);
  const [responses, setResponses] = useState({});
  const [isCompleted, setIsCompleted] = useState(false);

  // Timing
  const itemStartTime = useRef(Date.now());

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [pausing, setPausing] = useState(false);

  // Progress state
  const [progress, setProgress] = useState(null);

  // Load session and check consent
  useEffect(() => {
    async function loadSession() {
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
        setError(err.response?.data?.detail || 'Failed to load session');
      } finally {
        setLoading(false);
      }
    }
    loadSession();
  }, [sessionId]);

  // Load current module when consent is given
  const loadModule = useCallback(async () => {
    if (!consentGiven || isCompleted) return;
    try {
      setLoading(true);
      // Resume if paused
      if (session?.status === 'paused') {
        await api.put(`/sessions/${sessionId}/resume`);
      }

      const resp = await api.get(`/sessions/${sessionId}/next-module`);
      const data = resp.data;

      if (data.completed) {
        // All modules done — complete the session
        await api.post(`/sessions/${sessionId}/complete`);
        setIsCompleted(true);
      } else {
        setCurrentItems(data.items || []);
        setModuleInfo({
          name: data.module?.module_code || data.module?.name || 'Module',
          index: data.module?.sequence_position ?? 0,
          total: data.total_modules ?? 0,
        });
        setCurrentItemIndex(0);
        setResponses({});
        itemStartTime.current = Date.now();
      }

      // Refresh progress
      const progressResp = await api.get(`/sessions/${sessionId}/progress`);
      setProgress(progressResp.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load module');
    } finally {
      setLoading(false);
    }
  }, [consentGiven, isCompleted, session?.status, sessionId]);

  useEffect(() => {
    if (consentGiven && !isCompleted) {
      loadModule();
    }
  }, [consentGiven]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle consent submission
  const handleConsent = async (given) => {
    try {
      setConsentSubmitting(true);
      await api.post(`/sessions/${sessionId}/consent`, {
        use_case: session?.use_case || 'selection',
        consent_given: given,
      });
      setConsentGiven(true);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to record consent');
    } finally {
      setConsentSubmitting(false);
    }
  };

  // Handle response change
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

  // Navigate to next item
  const goToNextItem = () => {
    if (currentItemIndex < currentItems.length - 1) {
      setCurrentItemIndex((prev) => prev + 1);
      itemStartTime.current = Date.now();
    }
  };

  // Navigate to previous item
  const goToPrevItem = () => {
    if (currentItemIndex > 0) {
      setCurrentItemIndex((prev) => prev - 1);
      itemStartTime.current = Date.now();
    }
  };

  // Check if all items in module are answered
  const allAnswered = currentItems.length > 0 && currentItems.every((item) => responses[item.item_id]);

  // Submit module responses and advance
  const handleSubmitModule = async () => {
    try {
      setSubmitting(true);

      // Format responses for API
      const formattedResponses = currentItems.map((item, idx) => ({
        item_id: item.item_id,
        response_value: responses[item.item_id]?.value || null,
        response_time_ms: responses[item.item_id]?.response_time_ms || 0,
        sequence_position: idx + 1,
      }));

      // Submit responses
      await api.post(`/sessions/${sessionId}/responses`, {
        responses: formattedResponses,
      });

      // Advance to next module
      await api.post(`/sessions/${sessionId}/advance-module`);

      // Load next module
      await loadModule();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit responses');
    } finally {
      setSubmitting(false);
    }
  };

  // Pause assessment
  const handlePause = async () => {
    try {
      setPausing(true);
      await api.put(`/sessions/${sessionId}/pause`);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to pause session');
    } finally {
      setPausing(false);
    }
  };

  // --- Render ---

  if (loading && !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Loading assessment...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md text-center space-y-4">
          <p className="text-destructive font-medium">{error}</p>
          <Button variant="outline" onClick={() => navigate('/dashboard')}>
            Return to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  if (isCompleted) {
    return (
      <div className="min-h-screen bg-gray-50">
        <CompletionScreen useCase={session?.use_case} />
      </div>
    );
  }

  if (!consentGiven) {
    return (
      <div className="min-h-screen bg-gray-50">
        <ConsentScreen
          useCase={session?.use_case || 'selection'}
          onConsent={handleConsent}
          isSubmitting={consentSubmitting}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Loading next section...</p>
        </div>
      </div>
    );
  }

  const currentItem = currentItems[currentItemIndex];
  const currentResponse = currentItem ? responses[currentItem.item_id] : null;
  const isLastItem = currentItemIndex === currentItems.length - 1;
  const answeredCount = Object.keys(responses).length;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <header className="sticky top-0 z-10 bg-white border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-semibold text-gray-800">Nexus Assessment</h1>
          {moduleInfo && (
            <Badge variant="secondary">
              Module {moduleInfo.index} of {moduleInfo.total}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handlePause} disabled={pausing}>
            {pausing ? 'Pausing...' : 'Pause & Exit'}
          </Button>
        </div>
      </header>

      {/* Progress bar */}
      <div className="bg-white border-b px-4 py-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
          <span>
            {moduleInfo?.name} — Item {currentItemIndex + 1} of {currentItems.length}
          </span>
          <span>{answeredCount} of {currentItems.length} answered</span>
        </div>
        <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-300"
            style={{ width: `${currentItems.length > 0 ? (answeredCount / currentItems.length) * 100 : 0}%` }}
          />
        </div>
      </div>

      {/* Item content */}
      <div className="max-w-2xl mx-auto px-4 py-8">
        {currentItem && (
          <div className="mb-4 text-xs text-muted-foreground">
            Question {currentItemIndex + 1} of {currentItems.length}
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

        {/* Navigation */}
        <div className="flex items-center justify-between mt-8">
          <Button
            variant="outline"
            onClick={goToPrevItem}
            disabled={currentItemIndex === 0}
          >
            Previous
          </Button>

          <div className="flex gap-2">
            {isLastItem && allAnswered ? (
              <Button
                onClick={handleSubmitModule}
                disabled={submitting}
              >
                {submitting ? 'Submitting...' : 'Next Section'}
              </Button>
            ) : (
              <Button
                onClick={goToNextItem}
                disabled={!currentResponse || isLastItem}
              >
                Next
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
                  ? 'bg-primary scale-125'
                  : responses[item.item_id]
                    ? 'bg-primary/40'
                    : 'bg-muted-foreground/20'
                }`}
              title={`Item ${idx + 1}${responses[item.item_id] ? ' (answered)' : ''}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
