import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import * as api from '../../../api/agentIntake';

function baseLanguage(language) {
  return language?.startsWith('ar') ? 'ar' : 'en';
}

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
  const { i18n } = useTranslation();
  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  const start = useCallback(async () => {
    setPending(true);
    setError(null);
    try {
      setSession(await api.createSession(baseLanguage(i18n.language)));
    } catch (e) {
      setError(e);
    } finally {
      setPending(false);
    }
  }, [i18n.language]);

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
    if (!session) return;
    try {
      const data = await api.getSuggestions(session.id, i18n.language);
      setSession((prev) => (prev ? { ...prev, suggestions: data.suggestions || {} } : prev));
    } catch {
      // suggestions are optional; ignore failures silently
    }
  }, [session, i18n.language]);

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
