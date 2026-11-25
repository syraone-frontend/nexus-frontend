import { beforeEach, describe, test, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import i18n from '@/i18n';
import { useIntakeSession } from '../useIntakeSession';
import * as api from '../../../../api/agentIntake';

vi.mock('../../../../api/agentIntake');

describe('useIntakeSession', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    localStorage.clear();
    await i18n.changeLanguage('en');
  });

  test('postTurn sends the active language so a mid-chat switch is honoured', async () => {
    api.createSession.mockResolvedValue({
      id: 's1', current_stage: 'role_identity', turns: [], evidence: {}, status: 'in_progress',
    });
    api.postTurn.mockResolvedValue({
      id: 's1', current_stage: 'role_identity', turns: [], evidence: {}, status: 'in_progress',
    });
    const { result } = renderHook(() => useIntakeSession());
    await act(async () => { await result.current.start(); });
    await waitFor(() => expect(result.current.session.id).toBe('s1'));

    await act(async () => { await i18n.changeLanguage('ar'); });
    await act(async () => { await result.current.postTurn('مرحبا'); });

    expect(api.postTurn).toHaveBeenCalledWith('s1', 'مرحبا', 'ar');
  });

  test('start creates a session and stores it', async () => {
    api.createSession.mockResolvedValue({
      id: 's1',
      current_stage: 'role_identity',
      turns: [],
      evidence: {},
      status: 'in_progress',
    });
    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.start();
    });
    await waitFor(() => expect(result.current.session.id).toBe('s1'));
    expect(api.createSession).toHaveBeenCalledWith('en');
  });

  test('start passes Arabic when Arabic is the active UI language', async () => {
    await i18n.changeLanguage('ar');
    api.createSession.mockResolvedValue({
      id: 's1',
      current_stage: 'role_identity',
      turns: [],
      evidence: {},
      status: 'in_progress',
    });

    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.start();
    });

    expect(api.createSession).toHaveBeenCalledWith('ar');
  });

  test('start displays Arabic opening when persisted language is Arabic and backend returns English', async () => {
    localStorage.setItem('lang', 'ar');
    api.createSession.mockResolvedValue({
      id: 's1',
      current_stage: 'role_identity',
      turns: [
        {
          turn_index: 0,
          role: 'assistant',
          content: 'Could you provide the specific job title for this role?',
          stage: 'role_identity',
        },
      ],
      evidence: {},
      status: 'in_progress',
    });

    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.start();
    });

    expect(result.current.session.turns[0].content).toBe('لنبدأ. ما اسم الدور أو المنصب الذي تريد بناء التقييم له؟');
  });

  test('start displays English opening when persisted language is English and backend returns Arabic', async () => {
    localStorage.setItem('lang', 'en');
    api.createSession.mockResolvedValue({
      id: 's1',
      current_stage: 'role_identity',
      turns: [
        {
          turn_index: 0,
          role: 'assistant',
          content: 'لنبدأ. ما اسم الدور أو المنصب الذي تريد بناء التقييم له؟',
          stage: 'role_identity',
        },
      ],
      evidence: {},
      status: 'in_progress',
    });

    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.start();
    });

    expect(result.current.session.turns[0].content).toBe(
      "Let's begin. What role or job title should this assessment be built for?"
    );
  });

  test('postTurn updates session', async () => {
    api.createSession.mockResolvedValue({
      id: 's1',
      current_stage: 'role_identity',
      turns: [],
      evidence: {},
      status: 'in_progress',
    });
    api.postTurn.mockResolvedValue({
      id: 's1',
      current_stage: 'job_purpose',
      turns: [{ turn_index: 0, role: 'user', content: 'hi' }],
      evidence: { role_identity: { role_title: 'X' } },
      status: 'in_progress',
    });
    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.start();
    });
    await act(async () => {
      await result.current.postTurn('hi');
    });
    await waitFor(() =>
      expect(result.current.session.current_stage).toBe('job_purpose')
    );
  });

  test('resume loads an existing session by id', async () => {
    api.getSession.mockResolvedValue({
      id: 's-existing',
      current_stage: 'key_duties',
      turns: [{ turn_index: 0, role: 'assistant', content: 'welcome back' }],
      evidence: { role_identity: { role_title: 'X' } },
      status: 'in_progress',
    });
    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.resume('s-existing');
    });
    await waitFor(() => expect(result.current.session.id).toBe('s-existing'));
    expect(api.getSession).toHaveBeenCalledWith('s-existing');
    expect(result.current.session.current_stage).toBe('key_duties');
  });

  test('fetchSuggestions displays Arabic fallback when backend returns English in Arabic mode', async () => {
    localStorage.setItem('lang', 'ar');
    api.createSession.mockResolvedValue({
      id: 's1',
      current_stage: 'job_purpose',
      turns: [],
      evidence: { role_identity: { role_title: 'مدير مبيعات' } },
      status: 'in_progress',
    });
    api.getSuggestions.mockResolvedValue({
      suggestions: {
        job_purpose: 'The Sales Manager is responsible for leading the sales team to achieve growth.',
      },
    });

    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.start();
    });
    await act(async () => {
      await result.current.fetchSuggestions();
    });

    expect(result.current.session.suggestions.job_purpose).toContain('الهدف الرئيسي');
    expect(result.current.session.suggestions.job_purpose).not.toContain('The Sales Manager');
  });

  test('fetchSuggestions displays English fallback when backend returns Arabic in English mode', async () => {
    localStorage.setItem('lang', 'en');
    api.createSession.mockResolvedValue({
      id: 's1',
      current_stage: 'job_purpose',
      turns: [],
      evidence: { role_identity: { role_title: 'Sales Manager' } },
      status: 'in_progress',
    });
    api.getSuggestions.mockResolvedValue({
      suggestions: {
        job_purpose: 'الهدف الرئيسي من دور مدير المبيعات هو قيادة فريق المبيعات لتحقيق النمو.',
      },
    });

    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.start();
    });
    await act(async () => {
      await result.current.fetchSuggestions();
    });

    expect(result.current.session.suggestions.job_purpose).toContain('The main purpose');
    expect(result.current.session.suggestions.job_purpose).not.toContain('الهدف الرئيسي');
  });

  test('fetchSuggestions keeps its identity across session updates (no refetch loop)', async () => {
    api.createSession.mockResolvedValue({
      id: 's1', current_stage: 'job_purpose', turns: [],
      evidence: { role_identity: { role_title: 'Sales Manager' } }, status: 'in_progress',
    });
    // Empty suggestions: the case that used to loop via AgentIntake's effect.
    api.getSuggestions.mockResolvedValue({ suggestions: {} });

    const { result } = renderHook(() => useIntakeSession());
    await act(async () => { await result.current.start(); });
    const before = result.current.fetchSuggestions;
    await act(async () => { await result.current.fetchSuggestions(); });

    expect(result.current.fetchSuggestions).toBe(before);
    expect(api.getSuggestions).toHaveBeenCalledTimes(1);
    expect(api.getSuggestions).toHaveBeenCalledWith('s1', 'en');
  });

  test('postTurn shows the user message immediately, before the reply arrives', async () => {
    api.createSession.mockResolvedValue({
      id: 's1',
      current_stage: 'role_identity',
      turns: [],
      evidence: {},
      status: 'in_progress',
    });
    // Hold the server response open so we can inspect the optimistic state.
    let resolvePost;
    api.postTurn.mockReturnValue(new Promise((res) => { resolvePost = res; }));

    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.start();
    });

    let postPromise;
    await act(async () => {
      postPromise = result.current.postTurn('my answer');
    });

    // The user's turn is in the transcript while the reply is still in flight.
    expect(
      result.current.session.turns.some(
        (tn) => tn.role === 'user' && tn.content === 'my answer'
      )
    ).toBe(true);
    expect(result.current.pending).toBe(true);

    // Server responds with the authoritative session; optimistic turn is replaced.
    await act(async () => {
      resolvePost({
        id: 's1',
        current_stage: 'job_purpose',
        turns: [
          { turn_index: 0, role: 'user', content: 'my answer' },
          { turn_index: 1, role: 'assistant', content: 'Great, thanks.' },
        ],
        evidence: {},
        status: 'in_progress',
      });
      await postPromise;
    });

    expect(result.current.session.current_stage).toBe('job_purpose');
    expect(result.current.session.turns.every((tn) => !tn._optimistic)).toBe(true);
  });

  test('postTurn rolls back the optimistic turn when the request fails', async () => {
    api.createSession.mockResolvedValue({
      id: 's1',
      current_stage: 'role_identity',
      turns: [{ turn_index: 0, role: 'assistant', content: 'First question' }],
      evidence: {},
      status: 'in_progress',
    });
    api.postTurn.mockRejectedValue(new Error('boom'));

    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.start();
    });
    await act(async () => {
      await result.current.postTurn('my answer');
    });

    // Optimistic turn removed; original agent turn preserved; error surfaced.
    expect(
      result.current.session.turns.some((tn) => tn.content === 'my answer')
    ).toBe(false);
    expect(result.current.session.turns).toHaveLength(1);
    expect(result.current.error).toBeInstanceOf(Error);
  });

  test('fetchSuggestions keeps the same identity across session updates', async () => {
    // AgentIntake.jsx lists fetchSuggestions in a useEffect dependency array.
    // If fetchSuggestions got a new identity every time the session changed
    // (including from its own empty-suggestions response), that effect would
    // re-fire and re-call fetchSuggestions forever — an unbounded fetch loop,
    // observed live as 80+ requests/session once Gemini started returning
    // suggestions payloads OpenAI rarely did. Guard the fix by asserting the
    // reference itself never changes, regardless of how many times the
    // session updates.
    api.createSession.mockResolvedValue({
      id: 's1',
      current_stage: 'role_identity',
      turns: [],
      evidence: {},
      status: 'in_progress',
    });
    api.getSuggestions.mockResolvedValue({ suggestions: {} });
    api.postTurn.mockResolvedValue({
      id: 's1',
      current_stage: 'job_purpose',
      turns: [{ turn_index: 0, role: 'user', content: 'hi' }],
      evidence: { role_identity: { role_title: 'X' } },
      status: 'in_progress',
    });

    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.start();
    });
    const firstIdentity = result.current.fetchSuggestions;

    await act(async () => {
      await result.current.fetchSuggestions();
    });
    await act(async () => {
      await result.current.postTurn('hi');
    });

    expect(result.current.fetchSuggestions).toBe(firstIdentity);
  });
});
