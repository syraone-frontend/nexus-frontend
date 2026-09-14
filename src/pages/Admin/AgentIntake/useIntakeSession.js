import { useState, useCallback, useRef } from 'react';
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
  // Mirrors `session` without being a hook dependency, so fetchSuggestions
  // below can read the current id without taking on `session`'s identity —
  // `session` gets a new object reference on every update (including
  // fetchSuggestions' own no-op update when suggestions come back empty),
  // so depending on it directly made fetchSuggestions itself unstable. A
  // consumer effect that lists fetchSuggestions in its deps (AgentIntake.jsx)
  // would then re-fire every time fetchSuggestions' identity changed, which
  // re-called fetchSuggestions, which changed its identity again — an
  // unbounded fetch loop whenever the suggestions response ever came back
  // empty (e.g. the LLM's JSON failed to parse).
  const sessionRef = useRef(null);
  sessionRef.current = session;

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
      // Optimistically append the user's turn so it shows in the transcript
      // immediately, rather than only appearing once the agent's reply returns.
      setSession((prev) => {
        if (!prev) return prev;
        const turns = prev.turns ?? [];
        const nextIndex = turns.reduce((max, tn) => Math.max(max, tn.turn_index ?? -1), -1) + 1;
        return {
          ...prev,
          turns: [...turns, { turn_index: nextIndex, role: 'user', content: message, _optimistic: true }],
        };
      });
      try {
        // Server returns the authoritative session (incl. the real user turn +
        // agent reply); this full replace clears the optimistic placeholder.
        setSession(await api.postTurn(session.id, message));
      } catch (e) {
        setError(e);
        // Roll the optimistic turn back if the request failed.
        setSession((prev) =>
          prev ? { ...prev, turns: (prev.turns ?? []).filter((tn) => !tn._optimistic) } : prev
        );
      } finally {
        setPending(false);
      }
    },
    [session]
  );

  const fetchSuggestions = useCallback(async () => {
    const current = sessionRef.current;
    if (!current) return;
    try {
      const data = await api.getSuggestions(current.id);
      setSession((prev) => (prev ? { ...prev, suggestions: data.suggestions || {} } : prev));
    } catch {
      // suggestions are optional; ignore failures silently
    }
  }, []);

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
