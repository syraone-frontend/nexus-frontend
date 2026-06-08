import { useState, useCallback } from 'react';
import * as api from '../../../api/agentIntake';

/**
 * Hook that manages a single agent-intake session lifecycle.
 *
 * @returns {{
 *   session: object|null,
 *   error: Error|null,
 *   pending: boolean,
 *   start: () => Promise<void>,
 *   postTurn: (message: string) => Promise<void>,
 *   finalize: () => Promise<void>,
 * }}
 */
export function useIntakeSession() {
  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  const start = useCallback(async () => {
    setPending(true);
    setError(null);
    try {
      setSession(await api.createSession());
    } catch (e) {
      setError(e);
    } finally {
      setPending(false);
    }
  }, []);

  const postTurn = useCallback(
    async (message) => {
      if (!session) return;
      setPending(true);
      setError(null);
      try {
        setSession(await api.postTurn(session.id, message));
      } catch (e) {
        setError(e);
      } finally {
        setPending(false);
      }
    },
    [session]
  );

  const fetchSuggestions = useCallback(async () => {
    if (!session) return;
    try {
      const data = await api.getSuggestions(session.id);
      setSession((prev) => (prev ? { ...prev, suggestions: data.suggestions || {} } : prev));
    } catch {
      // suggestions are optional; ignore failures silently
    }
  }, [session]);

  const resume = useCallback(async (sessionId) => {
    setPending(true);
    setError(null);
    try {
      setSession(await api.getSession(sessionId));
    } catch (e) {
      setError(e);
    } finally {
      setPending(false);
    }
  }, []);

  const finalize = useCallback(async () => {
    if (!session) return;
    setPending(true);
    setError(null);
    try {
      setSession(await api.finalize(session.id));
    } catch (e) {
      setError(e);
    } finally {
      setPending(false);
    }
  }, [session]);

  return { session, error, pending, start, resume, postTurn, finalize, fetchSuggestions };
}
