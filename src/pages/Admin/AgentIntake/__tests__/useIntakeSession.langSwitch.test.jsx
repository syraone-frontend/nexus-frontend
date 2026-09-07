import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import i18n from '@/i18n';
import { useIntakeSession } from '../useIntakeSession';

/**
 * Reported: "the interface is displayed in Arabic, but the agent's first
 * message is written in English."
 *
 * Reproduction: land on the intake page in English (the transcript is fetched
 * and localized as English), then switch to Arabic. The UI chrome flips but the
 * already-loaded transcript keeps its English content, because nothing
 * re-localizes the session when the language changes.
 */
vi.mock('../../../../api/agentIntake', () => ({
  createSession: vi.fn(() => Promise.resolve({
    id: 's1',
    turns: [{ role: 'assistant', content: "Let's begin. What role or job title should this assessment be built for?" }],
    suggestions: {},
  })),
  postTurn: vi.fn(),
  fetchSession: vi.fn(),
  fetchSuggestions: vi.fn(),
  finalizeSession: vi.fn(),
}));

describe('intake transcript follows a language switch', () => {
  beforeEach(async () => {
    localStorage.setItem('lang', 'en');
    await i18n.changeLanguage('en');
  });
  afterAll(async () => {
    localStorage.setItem('lang', 'en');
    await i18n.changeLanguage('en');
  });

  it('re-localizes the opening turn when the user switches to Arabic', async () => {
    const { result } = renderHook(() => useIntakeSession());

    await act(async () => { await result.current.start(); });
    expect(result.current.session.turns[0].content).toMatch(/Let's begin/);

    // The user clicks AR.
    await act(async () => {
      localStorage.setItem('lang', 'ar');
      await i18n.changeLanguage('ar');
    });

    await waitFor(() => {
      expect(result.current.session.turns[0].content).toMatch(/[؀-ۿ]/);
    });
    expect(result.current.session.turns[0].content).not.toMatch(/Let's begin/);
  });
});
