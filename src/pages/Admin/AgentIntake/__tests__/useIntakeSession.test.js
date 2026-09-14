import { describe, test, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useIntakeSession } from '../useIntakeSession';
import * as api from '../../../../api/agentIntake';

vi.mock('../../../../api/agentIntake');

describe('useIntakeSession', () => {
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
